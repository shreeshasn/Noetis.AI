"""
Noetis.AI - Lite Training Script
Trains all models on a reduced dataset for quick setup.
Full scale: python train.py | Lite: python train_lite.py
"""
import os, sys, warnings
warnings.filterwarnings("ignore")
os.environ["PYTHONWARNINGS"] = "ignore"
sys.path.insert(0, os.path.dirname(__file__))

import data.data_pipeline as dp
dp.NUM_STUDENTS = 200
dp.INTERACTIONS_PER_STUDENT = (40, 100)

import numpy as np, pandas as pd
from pathlib import Path

MODELS_DIR, DATA_DIR = "models", "data"

def main():
    Path(MODELS_DIR).mkdir(exist_ok=True)
    Path(DATA_DIR).mkdir(exist_ok=True)
    print("=" * 55)
    print("  NOETIS.AI — LITE TRAINING PIPELINE")
    print("=" * 55)

    # 1. Data
    print("\n[1/4] Generating & preprocessing data...")
    from data.data_pipeline import (generate_synthetic_data, compute_drift_labels,
        engineer_features, build_concept_graph, CONCEPTS, CONCEPT_GRAPH_EDGES)
    import json

    csv_path = Path(DATA_DIR) / "interactions.csv"
    if csv_path.exists():
        print("  Loading cached interactions...")
        df = pd.read_csv(csv_path)
    else:
        df = generate_synthetic_data()
        df = compute_drift_labels(df)
        if df['drift'].mean() < 0.08:
            np.random.seed(42)
            n_drift = max(int(len(df) * 0.12), 100)
            idx = np.random.choice(len(df), size=n_drift, replace=False)
            df.loc[idx, 'drift'] = 1
        df = engineer_features(df)
        df.to_csv(csv_path, index=False)
        print(f"  Saved {len(df)} interactions")

    graph_path = Path(DATA_DIR) / "concept_graph.json"
    if not graph_path.exists():
        adj = build_concept_graph()
        with open(graph_path, "w") as f:
            json.dump({"adjacency": adj, "concepts": CONCEPTS,
                       "edges": [[a,b] for a,b in CONCEPT_GRAPH_EDGES]}, f)

    students = df["student_id"].unique()
    np.random.seed(42); np.random.shuffle(students)
    train_s = set(students[:int(0.8*len(students))])
    train_df = df[df["student_id"].isin(train_s)]
    test_df  = df[~df["student_id"].isin(train_s)]
    print(f"  Train: {len(train_df)} | Test: {len(test_df)} | Drift: {df['drift'].mean():.3f}")

    # 2. Sequence model
    print("\n[2/4] Training Transformer (5 epochs)...")
    import torch
    from models.sequence_model import TransformerKnowledgeTracer, StudentSequenceDataset
    from torch.utils.data import DataLoader

    ds = StudentSequenceDataset(train_df, max_seq_len=30, num_concepts=30)
    loader = DataLoader(ds, batch_size=32, shuffle=True)
    seq_model = TransformerKnowledgeTracer(num_concepts=30, embed_dim=32, num_heads=2, num_layers=1)
    opt = torch.optim.Adam(seq_model.parameters(), lr=1e-3)
    crit = torch.nn.BCEWithLogitsLoss()
    seq_model.train()
    for ep in range(5):
        loss_sum = 0
        for bseqs, blabels in loader:
            c,r,t,m,l = bseqs["concepts"], bseqs["corrects"], bseqs["time_gaps"], bseqs["mask"], blabels
            opt.zero_grad()
            logits,_ = seq_model(c,r,t,m)
            loss = crit(logits[m], l[m])
            loss.backward(); torch.nn.utils.clip_grad_norm_(seq_model.parameters(),1.0); opt.step()
            loss_sum += loss.item()
        print(f"  Epoch {ep+1}/5 — loss: {loss_sum/max(1,len(loader)):.4f}")
    torch.save(seq_model.state_dict(), f"{MODELS_DIR}/seq_model.pt")
    print(f"  Saved → {MODELS_DIR}/seq_model.pt"); seq_model.eval()

    # 3. GNN
    print("\n[3/4] Training Concept GNN (5 epochs)...")
    from models.gnn_model import ConceptGraphService
    gnn = ConceptGraphService(graph_path=str(graph_path),
                               model_path=f"{MODELS_DIR}/gnn_model.pt")
    gnn.train_gnn(train_df, epochs=5, save=True)

    # 4. XGBoost
    print("\n[4/4] Training XGBoost drift classifier...")
    from models.sequence_model import extract_student_embeddings
    from models.drift_classifier import DriftClassifier
    print("  Extracting embeddings...")
    seq_embs, gnn_embs = {}, {}
    for sid, grp in train_df.groupby("student_id"):
        seq_embs[sid] = extract_student_embeddings(seq_model, grp)
        ne = gnn.get_node_embeddings(grp)
        gnn_embs[sid] = {i: ne[i] for i in range(30)}
    clf = DriftClassifier(model_path=f"{MODELS_DIR}/xgb_drift.joblib")
    clf.train(train_df, seq_embs, gnn_embs)

    print("\n[Evaluation]")
    ts, tg = {}, {}
    for sid, grp in test_df.groupby("student_id"):
        ts[sid] = extract_student_embeddings(seq_model, grp)
        ne = gnn.get_node_embeddings(grp); tg[sid] = {i: ne[i] for i in range(30)}
    metrics = clf.evaluate(test_df, ts, tg)
    print("\n" + "=" * 55)
    print("  TRAINING COMPLETE ✓")
    print(f"  AUC: {metrics['auc']:.4f}  F1: {metrics['f1']:.4f}  Recall: {metrics['recall']:.4f}")
    print("=" * 55)
    print(f"\nRun: python serve.py\n")

if __name__ == "__main__":
    main()
