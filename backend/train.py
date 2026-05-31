"""
Noetis.AI - Training Script
Trains all models: Transformer, GNN, XGBoost drift classifier.
Run: python train.py
"""

import os
import sys
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))

from data.data_pipeline import prepare_datasets
from models.sequence_model import train_sequence_model, load_sequence_model, extract_student_embeddings
from models.gnn_model import ConceptGraphService
from models.drift_classifier import DriftClassifier, build_feature_matrix

MODELS_DIR = "models"
DATA_DIR = "data"

def main():
    os.makedirs(MODELS_DIR, exist_ok=True)
    os.makedirs(DATA_DIR, exist_ok=True)

    print("=" * 60)
    print("  NOETIS.AI — TRAINING PIPELINE")
    print("=" * 60)

    # Step 1: Data
    print("\n[1/4] Preparing data...")
    train_df, test_df, full_df = prepare_datasets(DATA_DIR)

    # Step 2: Sequence model
    print("\n[2/4] Training Transformer sequence model...")
    seq_model = train_sequence_model(
        train_df,
        num_concepts=30,
        epochs=8,
        batch_size=64,
        save_path=os.path.join(MODELS_DIR, "seq_model.pt")
    )

    # Step 3: GNN
    print("\n[3/4] Training Concept GNN...")
    gnn_service = ConceptGraphService(
        graph_path=os.path.join(DATA_DIR, "concept_graph.json"),
        model_path=os.path.join(MODELS_DIR, "gnn_model.pt")
    )
    gnn_service.train_gnn(train_df, epochs=5, save=True)

    # Step 4: Extract embeddings and train XGBoost
    print("\n[4/4] Building features and training XGBoost drift classifier...")

    # Extract seq embeddings for training students
    print("  Extracting sequence embeddings...")
    seq_embeddings = {}
    for student_id, group in train_df.groupby("student_id"):
        emb = extract_student_embeddings(seq_model, group)
        seq_embeddings[student_id] = emb

    # Extract GNN embeddings for training students
    print("  Extracting GNN embeddings...")
    gnn_embeddings = {}
    for student_id, group in train_df.groupby("student_id"):
        node_embs = gnn_service.get_node_embeddings(group)
        gnn_embeddings[student_id] = {i: node_embs[i] for i in range(30)}

    # Train classifier
    classifier = DriftClassifier(
        model_path=os.path.join(MODELS_DIR, "xgb_drift.joblib")
    )
    classifier.train(train_df, seq_embeddings, gnn_embeddings)

    # Evaluate on test set
    print("\n[Evaluation]")
    test_seq_embs = {}
    for student_id, group in test_df.groupby("student_id"):
        emb = extract_student_embeddings(seq_model, group)
        test_seq_embs[student_id] = emb

    test_gnn_embs = {}
    for student_id, group in test_df.groupby("student_id"):
        node_embs = gnn_service.get_node_embeddings(group)
        test_gnn_embs[student_id] = {i: node_embs[i] for i in range(30)}

    metrics = classifier.evaluate(test_df, test_seq_embs, test_gnn_embs)

    print("\n" + "=" * 60)
    print("  TRAINING COMPLETE")
    print(f"  AUC:       {metrics['auc']:.4f}")
    print(f"  F1 Score:  {metrics['f1']:.4f}")
    print(f"  Precision: {metrics['precision']:.4f}")
    print(f"  Recall:    {metrics['recall']:.4f}")
    print("=" * 60)
    print(f"\nAll models saved to: {MODELS_DIR}/")
    print("Run 'python serve.py' to start the API server.")


if __name__ == "__main__":
    main()
