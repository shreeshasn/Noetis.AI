"""
Noetis.AI - Drift Classifier (XGBoost)
Combines sequence model embeddings, GNN embeddings, and engineered features
to predict cognitive drift events.
"""

import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.model_selection import StratifiedKFold
from sklearn.metrics import (roc_auc_score, f1_score, precision_score,
                              recall_score, classification_report)
from sklearn.calibration import CalibratedClassifierCV
import shap
import joblib
import os


FEATURE_COLS = [
    "rolling_correct_5", "streak_wrong", "streak_correct",
    "decay_factor", "student_rolling_acc", "concept_difficulty",
    "elapsed_time", "time_gap"
]


def build_feature_matrix(df, seq_embeddings_map=None, gnn_embeddings_map=None):
    """Build feature matrix for XGBoost training/inference."""
    base_features = df[FEATURE_COLS].fillna(0.5).values

    # Optionally append sequence / GNN embeddings
    parts = [base_features]

    if seq_embeddings_map:
        seq_cols = []
        for _, row in df.iterrows():
            emb = seq_embeddings_map.get(int(row["student_id"]), np.zeros(64))
            seq_cols.append(emb[:16])  # Use first 16 dims for speed
        parts.append(np.array(seq_cols))

    if gnn_embeddings_map:
        gnn_cols = []
        for _, row in df.iterrows():
            emb_map = gnn_embeddings_map.get(int(row["student_id"]), {})
            cid = int(row["concept_id"])
            emb = emb_map.get(cid, np.zeros(16))
            gnn_cols.append(emb)
        parts.append(np.array(gnn_cols))

    X = np.hstack(parts)
    return X


class DriftClassifier:
    def __init__(self, model_path="models/xgb_drift.joblib"):
        self.model_path = model_path
        self.model = None
        self.explainer = None
        self.feature_names = FEATURE_COLS + ["seq_" + str(i) for i in range(16)] + \
                             ["gnn_" + str(i) for i in range(16)]

    def train(self, train_df, seq_embeddings_map=None, gnn_embeddings_map=None):
        """Train XGBoost drift classifier."""
        print("Training XGBoost drift classifier...")
        X = build_feature_matrix(train_df, seq_embeddings_map, gnn_embeddings_map)
        y = train_df["drift"].values

        print(f"  Features: {X.shape}, Drift rate: {y.mean():.3f}")

        # Handle class imbalance
        scale_pos_weight = (y == 0).sum() / max(1, (y == 1).sum())

        self.model = xgb.XGBClassifier(
            n_estimators=100,
            max_depth=6,
            learning_rate=0.1,
            scale_pos_weight=scale_pos_weight,
            use_label_encoder=False,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1
        )

        # Cross-validation
        skf = StratifiedKFold(n_splits=3, shuffle=True, random_state=42)
        cv_aucs = []
        for fold, (train_idx, val_idx) in enumerate(skf.split(X, y)):
            self.model.fit(X[train_idx], y[train_idx],
                           eval_set=[(X[val_idx], y[val_idx])],
                           verbose=False)
            val_prob = self.model.predict_proba(X[val_idx])[:, 1]
            auc = roc_auc_score(y[val_idx], val_prob)
            cv_aucs.append(auc)
            print(f"    Fold {fold+1} AUC: {auc:.4f}")

        print(f"  Mean CV AUC: {np.mean(cv_aucs):.4f} ± {np.std(cv_aucs):.4f}")

        # Final fit on all data
        self.model.fit(X, y, verbose=False)

        # SHAP explainer
        self.explainer = shap.TreeExplainer(self.model)

        # Save
        os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
        joblib.dump({"model": self.model, "feature_names": self.feature_names[:X.shape[1]]},
                    self.model_path)
        print(f"  Saved classifier to {self.model_path}")

        return self.model

    def load(self):
        if os.path.exists(self.model_path):
            data = joblib.load(self.model_path)
            self.model = data["model"]
            self.feature_names = data.get("feature_names", self.feature_names)
            self.explainer = shap.TreeExplainer(self.model)
            print(f"Loaded drift classifier from {self.model_path}")
            return True
        return False

    def predict(self, feature_vector):
        """Predict drift probability for a single sample."""
        if self.model is None:
            return 0.5
        X = np.array(feature_vector).reshape(1, -1)
        # Pad/truncate to expected feature count
        expected = self.model.n_features_in_
        if X.shape[1] < expected:
            X = np.hstack([X, np.zeros((1, expected - X.shape[1]))])
        elif X.shape[1] > expected:
            X = X[:, :expected]
        prob = self.model.predict_proba(X)[0, 1]
        return float(prob)

    def predict_batch(self, X):
        """Predict for a batch."""
        if self.model is None:
            return np.full(len(X), 0.5)
        expected = self.model.n_features_in_
        if X.shape[1] < expected:
            X = np.hstack([X, np.zeros((X.shape[0], expected - X.shape[1]))])
        elif X.shape[1] > expected:
            X = X[:, :expected]
        return self.model.predict_proba(X)[:, 1]

    def explain(self, feature_vector, feature_names=None):
        """Compute SHAP values for a prediction."""
        if self.explainer is None:
            return {}
        X = np.array(feature_vector).reshape(1, -1)
        expected = self.model.n_features_in_
        if X.shape[1] < expected:
            X = np.hstack([X, np.zeros((1, expected - X.shape[1]))])
        elif X.shape[1] > expected:
            X = X[:, :expected]

        shap_vals = self.explainer.shap_values(X)
        if isinstance(shap_vals, list):
            shap_vals = shap_vals[1]

        names = (feature_names or self.feature_names)[:expected]
        if len(names) < expected:
            names = names + [f"feat_{i}" for i in range(len(names), expected)]

        result = {}
        for i, name in enumerate(names[:expected]):
            result[name] = float(shap_vals[0, i])

        return result

    def evaluate(self, test_df, seq_embeddings_map=None, gnn_embeddings_map=None):
        """Evaluate on test set."""
        X = build_feature_matrix(test_df, seq_embeddings_map, gnn_embeddings_map)
        y = test_df["drift"].values

        probs = self.predict_batch(X)
        preds = (probs >= 0.5).astype(int)

        metrics = {
            "auc": float(roc_auc_score(y, probs)),
            "f1": float(f1_score(y, preds, zero_division=0)),
            "precision": float(precision_score(y, preds, zero_division=0)),
            "recall": float(recall_score(y, preds, zero_division=0)),
            "drift_rate": float(y.mean()),
        }
        print("\nEvaluation Results:")
        for k, v in metrics.items():
            print(f"  {k}: {v:.4f}")
        return metrics
