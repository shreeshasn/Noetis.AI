"""
Noetis.AI - Sequence Model (Transformer-based Knowledge Tracer)
Implements SAINT-inspired Transformer for modeling student learning trajectories.
"""

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import Dataset, DataLoader
import pandas as pd
import os

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


class StudentSequenceDataset(Dataset):
    def __init__(self, df, max_seq_len=50, num_concepts=30):
        self.max_seq_len = max_seq_len
        self.num_concepts = num_concepts
        self.sequences = []
        self.labels = []

        for student_id, group in df.groupby("student_id"):
            group = group.sort_values("timestamp")
            concepts = group["concept_id"].values
            corrects = group["correct"].values
            drifts = group["drift"].values
            time_gaps = group["time_gap"].values

            for start in range(0, max(1, len(concepts) - max_seq_len + 1), max_seq_len // 2):
                end = start + max_seq_len
                c = concepts[start:end]
                r = corrects[start:end]
                d = drifts[start:end]
                t = time_gaps[start:end]

                # Pad
                pad_len = max_seq_len - len(c)
                c = np.pad(c, (0, pad_len), constant_values=num_concepts)
                r = np.pad(r, (0, pad_len), constant_values=0)
                d = np.pad(d, (0, pad_len), constant_values=0)
                t = np.pad(t.astype(float), (0, pad_len), constant_values=0)
                mask = np.array([1] * (max_seq_len - pad_len) + [0] * pad_len)

                self.sequences.append({
                    "concepts": torch.tensor(c, dtype=torch.long),
                    "corrects": torch.tensor(r, dtype=torch.float),
                    "time_gaps": torch.tensor(np.log1p(t), dtype=torch.float),
                    "mask": torch.tensor(mask, dtype=torch.bool),
                })
                self.labels.append(torch.tensor(d, dtype=torch.float))

    def __len__(self):
        return len(self.sequences)

    def __getitem__(self, idx):
        return self.sequences[idx], self.labels[idx]


class TransformerKnowledgeTracer(nn.Module):
    def __init__(self, num_concepts=30, embed_dim=64, num_heads=4, num_layers=2, dropout=0.1):
        super().__init__()
        self.num_concepts = num_concepts
        self.embed_dim = embed_dim

        # +1 for padding token
        self.concept_embed = nn.Embedding(num_concepts + 1, embed_dim, padding_idx=num_concepts)
        self.correct_embed = nn.Embedding(2, embed_dim)
        self.time_proj = nn.Linear(1, embed_dim)

        encoder_layer = nn.TransformerEncoderLayer(
            d_model=embed_dim, nhead=num_heads,
            dim_feedforward=embed_dim * 4, dropout=dropout,
            batch_first=True
        )
        self.transformer = nn.TransformerEncoder(encoder_layer, num_layers=num_layers)
        self.output_proj = nn.Linear(embed_dim, 1)
        self.dropout = nn.Dropout(dropout)

    def forward(self, concepts, corrects, time_gaps, mask=None):
        # concepts: (B, T), corrects: (B, T), time_gaps: (B, T)
        c_emb = self.concept_embed(concepts)
        r_emb = self.correct_embed(corrects.long())
        t_emb = self.time_proj(time_gaps.unsqueeze(-1))

        x = c_emb + r_emb + t_emb
        x = self.dropout(x)

        # Create key padding mask (True = ignore)
        if mask is not None:
            src_key_padding_mask = ~mask  # (B, T)
        else:
            src_key_padding_mask = None

        # Causal mask
        T = x.size(1)
        causal_mask = torch.triu(torch.ones(T, T, device=x.device), diagonal=1).bool()

        hidden = self.transformer(x, mask=causal_mask,
                                  src_key_padding_mask=src_key_padding_mask)
        logits = self.output_proj(hidden).squeeze(-1)  # (B, T)
        return logits, hidden

    def get_embeddings(self, concepts, corrects, time_gaps, mask=None):
        """Return hidden states for feature extraction."""
        with torch.no_grad():
            _, hidden = self.forward(concepts, corrects, time_gaps, mask)
        return hidden


def train_sequence_model(train_df, num_concepts=30, epochs=10, batch_size=32, save_path="models/seq_model.pt"):
    """Train the Transformer knowledge tracer."""
    print(f"Training Transformer on {DEVICE}...")
    dataset = StudentSequenceDataset(train_df, num_concepts=num_concepts)
    loader = DataLoader(dataset, batch_size=batch_size, shuffle=True, num_workers=0)

    model = TransformerKnowledgeTracer(num_concepts=num_concepts).to(DEVICE)
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
    criterion = nn.BCEWithLogitsLoss()

    model.train()
    for epoch in range(epochs):
        total_loss = 0
        for batch_seqs, batch_labels in loader:
            concepts = batch_seqs["concepts"].to(DEVICE)
            corrects = batch_seqs["corrects"].to(DEVICE)
            time_gaps = batch_seqs["time_gaps"].to(DEVICE)
            mask = batch_seqs["mask"].to(DEVICE)
            labels = batch_labels.to(DEVICE)

            optimizer.zero_grad()
            logits, _ = model(concepts, corrects, time_gaps, mask)

            # Only compute loss on non-padded positions
            loss = criterion(logits[mask], labels[mask])
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            total_loss += loss.item()

        avg_loss = total_loss / max(1, len(loader))
        print(f"  Epoch {epoch+1}/{epochs} — Loss: {avg_loss:.4f}")

    os.makedirs(os.path.dirname(save_path), exist_ok=True)
    torch.save(model.state_dict(), save_path)
    print(f"  Saved sequence model to {save_path}")
    return model


def load_sequence_model(path="models/seq_model.pt", num_concepts=30):
    model = TransformerKnowledgeTracer(num_concepts=num_concepts, embed_dim=64, num_heads=4, num_layers=2)
    if os.path.exists(path):
        model.load_state_dict(torch.load(path, map_location=DEVICE))
        print(f"Loaded sequence model from {path}")
    else:
        print(f"No model found at {path}, using random weights")
    model.eval()
    return model.to(DEVICE)


def extract_student_embeddings(model, student_df, num_concepts=30, max_seq_len=50):
    """Extract the final hidden state embedding for a student."""
    group = student_df.sort_values("timestamp")
    concepts = group["concept_id"].values[-max_seq_len:]
    corrects = group["correct"].values[-max_seq_len:]
    time_gaps = group["time_gap"].values[-max_seq_len:]

    pad_len = max_seq_len - len(concepts)
    concepts_p = np.pad(concepts, (0, pad_len), constant_values=num_concepts)
    corrects_p = np.pad(corrects, (0, pad_len), constant_values=0)
    tg_p = np.pad(time_gaps.astype(float), (0, pad_len), constant_values=0)
    mask = np.array([True] * (max_seq_len - pad_len) + [False] * pad_len)

    c = torch.tensor(concepts_p, dtype=torch.long).unsqueeze(0).to(DEVICE)
    r = torch.tensor(corrects_p, dtype=torch.float).unsqueeze(0).to(DEVICE)
    t = torch.tensor(np.log1p(tg_p), dtype=torch.float).unsqueeze(0).to(DEVICE)
    m = torch.tensor(mask, dtype=torch.bool).unsqueeze(0).to(DEVICE)

    hidden = model.get_embeddings(c, r, t, m)
    # Return last valid hidden state
    last_valid = (max_seq_len - pad_len - 1) if pad_len < max_seq_len else 0
    return hidden[0, last_valid, :].cpu().numpy()
