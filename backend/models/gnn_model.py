"""
Noetis.AI - Concept Graph Neural Network
GraphSAGE-inspired GNN for propagating student mastery across related concepts.
"""

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
import json
import os

NUM_CONCEPTS = 30


class GraphSAGELayer(nn.Module):
    def __init__(self, in_dim, out_dim):
        super().__init__()
        self.W = nn.Linear(in_dim * 2, out_dim)
        self.norm = nn.LayerNorm(out_dim)

    def forward(self, node_features, adj_list):
        """
        node_features: (N, in_dim)
        adj_list: dict {node_id: [neighbor_ids]}
        """
        N = node_features.size(0)
        agg = torch.zeros(N, node_features.size(1), device=node_features.device)

        for i in range(N):
            neighbors = adj_list.get(str(i), adj_list.get(i, []))
            if neighbors:
                neighbor_feats = node_features[neighbors]
                agg[i] = neighbor_feats.mean(0)
            else:
                agg[i] = node_features[i]

        combined = torch.cat([node_features, agg], dim=-1)
        out = F.relu(self.norm(self.W(combined)))
        return out


class ConceptGNN(nn.Module):
    def __init__(self, in_dim=8, hidden_dim=32, out_dim=16, num_layers=2):
        super().__init__()
        self.layers = nn.ModuleList()
        dims = [in_dim] + [hidden_dim] * (num_layers - 1) + [out_dim]
        for i in range(num_layers):
            self.layers.append(GraphSAGELayer(dims[i], dims[i + 1]))

    def forward(self, node_features, adj_list):
        x = node_features
        for layer in self.layers:
            x = layer(x, adj_list)
        return x


class ConceptGraphService:
    """Manages the concept graph and GNN inference."""

    def __init__(self, graph_path="data/concept_graph.json", model_path="models/gnn_model.pt"):
        self.graph_path = graph_path
        self.model_path = model_path
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.adj_list = {}
        self.concept_names = []
        self.edges = []
        self.gnn = ConceptGNN().to(self.device)
        self._load_graph()

    def _load_graph(self):
        if os.path.exists(self.graph_path):
            with open(self.graph_path) as f:
                data = json.load(f)
            self.adj_list = {int(k): v for k, v in data["adjacency"].items()}
            self.concept_names = data["concepts"]
            self.edges = data["edges"]
        else:
            # Default empty graph
            self.adj_list = {i: [] for i in range(NUM_CONCEPTS)}
            self.concept_names = [f"Concept_{i}" for i in range(NUM_CONCEPTS)]
            self.edges = []

        if os.path.exists(self.model_path):
            self.gnn.load_state_dict(torch.load(self.model_path, map_location=self.device))
        self.gnn.eval()

    def compute_node_features(self, student_df):
        """Compute per-concept features for a student."""
        features = np.zeros((NUM_CONCEPTS, 8))
        for concept_id in range(NUM_CONCEPTS):
            cdf = student_df[student_df["concept_id"] == concept_id]
            if len(cdf) == 0:
                features[concept_id] = [0.5, 0, 0, 0, 0, 0, 0, 0]
                continue
            acc = cdf["correct"].mean()
            recent_acc = cdf["correct"].values[-5:].mean() if len(cdf) >= 5 else acc
            n_attempts = min(len(cdf) / 20.0, 1.0)
            streak_wrong = cdf["streak_wrong"].values[-1] / 10.0 if "streak_wrong" in cdf else 0
            streak_correct = cdf["streak_correct"].values[-1] / 10.0 if "streak_correct" in cdf else 0
            rolling_acc = cdf["rolling_correct_5"].values[-1] if "rolling_correct_5" in cdf else acc
            decay = cdf["decay_factor"].values[-1] if "decay_factor" in cdf else 0.5
            concept_diff = cdf["concept_difficulty"].values[-1] if "concept_difficulty" in cdf else 0.5
            features[concept_id] = [acc, recent_acc, n_attempts, streak_wrong,
                                     streak_correct, rolling_acc, decay, concept_diff]
        return features

    def get_node_embeddings(self, student_df):
        """Run GNN on student's concept features."""
        node_features = self.compute_node_features(student_df)
        x = torch.tensor(node_features, dtype=torch.float).to(self.device)
        with torch.no_grad():
            embeddings = self.gnn(x, self.adj_list)
        return embeddings.cpu().numpy()

    def get_graph_data(self):
        """Return graph structure for frontend."""
        nodes = []
        for i, name in enumerate(self.concept_names):
            nodes.append({"id": i, "name": name})
        edges = [{"source": a, "target": b} for a, b in self.edges]
        return {"nodes": nodes, "edges": edges}

    def train_gnn(self, train_df, epochs=5, save=True):
        """Train GNN with unsupervised graph reconstruction loss."""
        print("Training GNN...")
        optimizer = torch.optim.Adam(self.gnn.parameters(), lr=1e-3)
        self.gnn.train()

        for epoch in range(epochs):
            total_loss = 0
            count = 0
            for student_id, group in train_df.groupby("student_id"):
                if count > 100:  # Limit for speed
                    break
                node_features = self.compute_node_features(group)
                x = torch.tensor(node_features, dtype=torch.float).to(self.device)
                embeddings = self.gnn(x, self.adj_list)

                # Reconstruction loss: connected nodes should have similar embeddings
                loss = torch.tensor(0.0, device=self.device)
                for a, b in self.edges:
                    loss += F.mse_loss(embeddings[a], embeddings[b].detach())
                loss = loss / max(1, len(self.edges))

                optimizer.zero_grad()
                loss.backward()
                optimizer.step()
                total_loss += loss.item()
                count += 1

            print(f"  GNN Epoch {epoch+1}/{epochs} — Loss: {total_loss/max(1,count):.4f}")

        self.gnn.eval()
        if save:
            os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
            torch.save(self.gnn.state_dict(), self.model_path)
            print(f"  Saved GNN to {self.model_path}")
