"""
Noetis.AI - Drift Engine
Orchestrates the sequence model, GNN, and drift classifier to produce
per-concept drift risk scores for students.
"""

import numpy as np
import pandas as pd
import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))

from models.sequence_model import load_sequence_model, extract_student_embeddings
from models.gnn_model import ConceptGraphService
from models.drift_classifier import DriftClassifier, build_feature_matrix, FEATURE_COLS

NUM_CONCEPTS = 30


class DriftEngine:
    def __init__(self, models_dir="models", data_dir="data"):
        self.models_dir = models_dir
        self.data_dir = data_dir
        self.seq_model = None
        self.gnn_service = None
        self.classifier = None
        self._loaded = False

    def load(self):
        """Load all trained models."""
        print("Loading Noetis.AI Drift Engine...")

        self.seq_model = load_sequence_model(
            path=os.path.join(self.models_dir, "seq_model.pt")
        )

        self.gnn_service = ConceptGraphService(
            graph_path=os.path.join(self.data_dir, "concept_graph.json"),
            model_path=os.path.join(self.models_dir, "gnn_model.pt")
        )

        self.classifier = DriftClassifier(
            model_path=os.path.join(self.models_dir, "xgb_drift.joblib")
        )
        self.classifier.load()
        self._loaded = True
        print("Drift Engine loaded successfully.")

    def analyze_student(self, student_df):
        """
        Full analysis pipeline for a student.
        Returns per-concept drift scores, timeline data, and SHAP explanations.
        """
        if not self._loaded:
            self.load()

        student_df = student_df.sort_values("timestamp").reset_index(drop=True)

        # 1. Extract sequence embedding
        seq_emb = extract_student_embeddings(self.seq_model, student_df)

        # 2. Get GNN node embeddings
        gnn_embeddings = self.gnn_service.get_node_embeddings(student_df)

        # 3. Per-concept analysis
        concept_results = {}
        for concept_id in range(NUM_CONCEPTS):
            cdf = student_df[student_df["concept_id"] == concept_id]

            if len(cdf) == 0:
                concept_results[concept_id] = {
                    "concept_id": concept_id,
                    "concept_name": self.gnn_service.concept_names[concept_id],
                    "drift_prob": 0.1,
                    "attempts": 0,
                    "accuracy": None,
                    "recent_accuracy": None,
                    "streak_wrong": 0,
                    "status": "unseen",
                    "shap_values": {}
                }
                continue

            # Build feature vector for latest observation
            latest = cdf.iloc[-1]
            feat_vector = []
            for col in FEATURE_COLS:
                feat_vector.append(float(latest.get(col, 0)))

            # Append seq embedding (first 16 dims)
            feat_vector.extend(seq_emb[:16].tolist())

            # Append GNN embedding for this concept
            feat_vector.extend(gnn_embeddings[concept_id].tolist())

            drift_prob = self.classifier.predict(feat_vector)
            shap_vals = self.classifier.explain(feat_vector)

            acc = float(cdf["correct"].mean())
            recent_acc = float(cdf["correct"].values[-5:].mean()) if len(cdf) >= 5 else acc
            streak_wrong = int(cdf["streak_wrong"].values[-1]) if "streak_wrong" in cdf else 0

            # Determine status
            if drift_prob > 0.7:
                status = "drifting"
            elif drift_prob > 0.4:
                status = "at_risk"
            elif acc > 0.7:
                status = "mastered"
            else:
                status = "learning"

            concept_results[concept_id] = {
                "concept_id": concept_id,
                "concept_name": self.gnn_service.concept_names[concept_id],
                "drift_prob": round(drift_prob, 4),
                "attempts": len(cdf),
                "accuracy": round(acc, 4),
                "recent_accuracy": round(recent_acc, 4),
                "streak_wrong": streak_wrong,
                "status": status,
                "shap_values": {k: round(v, 4) for k, v in list(shap_vals.items())[:8]}
            }

        # 4. Timeline data
        timeline = self._build_timeline(student_df)

        # 5. Overall stats
        overall = {
            "total_attempts": len(student_df),
            "overall_accuracy": round(float(student_df["correct"].mean()), 4),
            "concepts_seen": int((student_df["concept_id"].nunique())),
            "drift_alerts": sum(1 for r in concept_results.values() if r["status"] == "drifting"),
            "at_risk": sum(1 for r in concept_results.values() if r["status"] == "at_risk"),
            "mastered": sum(1 for r in concept_results.values() if r["status"] == "mastered"),
        }

        return {
            "concepts": concept_results,
            "timeline": timeline,
            "overall": overall,
            "graph": self.gnn_service.get_graph_data()
        }

    def _build_timeline(self, student_df, bins=40):
        """Build heatmap-style timeline data."""
        df = student_df.copy()
        if len(df) == 0:
            return []

        df["time_idx"] = pd.cut(range(len(df)), bins=min(bins, len(df)),
                                 labels=False, duplicates="drop")

        timeline = []
        for concept_id in df["concept_id"].unique():
            cdf = df[df["concept_id"] == concept_id]
            for _, row in cdf.iterrows():
                timeline.append({
                    "concept_id": int(row["concept_id"]),
                    "concept_name": self.gnn_service.concept_names[int(row["concept_id"])],
                    "time_idx": int(row.get("time_idx", 0) or 0),
                    "correct": int(row["correct"]),
                    "timestamp": int(row["timestamp"]),
                    "drift": int(row.get("drift", 0)),
                })

        return timeline

    def simulate(self, student_df, modifications):
        """
        What-if simulation.
        modifications: dict of {concept_id: {"correct": 1/0, "streak_reset": bool}}
        """
        import numpy as np

        sim_df = student_df.copy().sort_values("timestamp").reset_index(drop=True)

        for concept_id_str, changes in modifications.items():
            concept_id = int(concept_id_str)
            mask = sim_df["concept_id"] == concept_id
            if not any(mask):
                continue
            if "correct" in changes:
                sim_df.loc[mask, "correct"] = int(changes["correct"])
            if changes.get("streak_reset"):
                sim_df.loc[mask, "streak_wrong"] = 0
                sim_df.loc[mask, "streak_correct"] = 5

        # Recompute rolling features so classifier sees changed values
        if "rolling_correct_5" in sim_df.columns:
            sim_df["rolling_correct_5"] = (
                sim_df.groupby(["student_id", "concept_id"])["correct"]
                .transform(lambda x: x.shift(1).rolling(5, min_periods=1).mean())
                .fillna(0.5)
            )
        if "student_rolling_acc" in sim_df.columns:
            sim_df["student_rolling_acc"] = (
                sim_df.groupby("student_id")["correct"]
                .transform(lambda x: x.shift(1).rolling(10, min_periods=1).mean())
                .fillna(0.5)
            )
        # Recompute streaks
        def _streaks(series, val):
            result, count = [], 0
            for v in series:
                count = count + 1 if v == val else 0
                result.append(count)
            return result

        for (sid, cid), grp in sim_df.groupby(["student_id", "concept_id"]):
            idx = grp.index
            sim_df.loc[idx, "streak_wrong"]   = _streaks(grp["correct"].values, 0)
            sim_df.loc[idx, "streak_correct"]  = _streaks(grp["correct"].values, 1)

        result = self.analyze_student(sim_df)
        return result

    def get_graph(self):
        if not self._loaded:
            self.load()
        return self.gnn_service.get_graph_data()
