"""
Noetis.AI - Data Generation & Preprocessing Module
Generates synthetic EdNet-style data for demo purposes and handles preprocessing.
"""

import numpy as np
import pandas as pd
import json
import os
from pathlib import Path
import random

SEED = 42
np.random.seed(SEED)
random.seed(SEED)

# --- Constants ---
NUM_STUDENTS = 500
NUM_QUESTIONS = 200
NUM_CONCEPTS = 30
INTERACTIONS_PER_STUDENT = (50, 200)

CONCEPTS = [
    "Algebra", "Calculus", "Trigonometry", "Statistics", "Probability",
    "Linear Algebra", "Differential Equations", "Number Theory", "Geometry", "Logic",
    "Recursion", "Data Structures", "Algorithms", "Sorting", "Graph Theory",
    "Dynamic Programming", "Complexity Theory", "Combinatorics", "Set Theory", "Functions",
    "Limits", "Derivatives", "Integrals", "Series", "Matrices",
    "Vectors", "Polynomials", "Inequalities", "Sequences", "Proofs"
]

CONCEPT_GRAPH_EDGES = [
    (0, 2), (0, 1), (1, 5), (1, 6), (0, 16), (2, 3),
    (3, 4), (5, 24), (5, 25), (1, 22), (1, 21), (1, 20),
    (10, 11), (11, 12), (12, 13), (12, 14), (14, 17),
    (15, 12), (15, 7), (10, 18), (0, 26), (0, 27), (0, 28),
    (6, 1), (19, 7), (23, 1), (9, 18)
]


def generate_synthetic_data():
    """Generate synthetic EdNet-style interaction data."""
    print("Generating synthetic student interaction data...")
    all_interactions = []
    all_labels = []

    for student_id in range(NUM_STUDENTS):
        n_interactions = np.random.randint(*INTERACTIONS_PER_STUDENT)
        base_skill = np.random.beta(2, 2)  # overall skill level
        concept_mastery = {c: np.clip(base_skill + np.random.normal(0, 0.15), 0.1, 0.95)
                           for c in range(NUM_CONCEPTS)}
        drift_concepts = random.sample(range(NUM_CONCEPTS), k=random.randint(1, 4))

        timestamp = 1_600_000_000 + student_id * 10000
        prev_concept = None

        for i in range(n_interactions):
            concept_id = random.randint(0, NUM_CONCEPTS - 1)
            question_id = random.randint(0, NUM_QUESTIONS - 1)
            elapsed_time = max(5, int(np.random.exponential(60)))
            dt = max(10, int(np.random.exponential(300)))
            timestamp += dt

            # Simulate drift midway through
            drift_factor = 1.0
            if concept_id in drift_concepts and i > n_interactions // 2:
                drift_factor = 0.4  # mastery drops

            prob_correct = np.clip(concept_mastery[concept_id] * drift_factor, 0.05, 0.95)
            correct = int(np.random.random() < prob_correct)

            # Slowly update mastery (learning effect)
            if correct:
                concept_mastery[concept_id] = min(0.95, concept_mastery[concept_id] + 0.01)
            else:
                concept_mastery[concept_id] = max(0.05, concept_mastery[concept_id] - 0.005)

            all_interactions.append({
                "student_id": student_id,
                "timestamp": timestamp,
                "question_id": question_id,
                "concept_id": concept_id,
                "concept_name": CONCEPTS[concept_id],
                "correct": correct,
                "elapsed_time": elapsed_time,
                "time_gap": dt,
            })

        print(f"\r  Students generated: {student_id+1}/{NUM_STUDENTS}", end="")

    print("\nDone generating interactions.")
    df = pd.DataFrame(all_interactions)
    df = df.sort_values(["student_id", "timestamp"]).reset_index(drop=True)
    return df


def compute_drift_labels(df, window=4, threshold=0.25):
    """Label drift events for each student-concept pair."""
    print("Computing drift labels...")
    df = df.copy()
    df["drift"] = 0

    for (student_id, concept_id), group in df.groupby(["student_id", "concept_id"]):
        if len(group) < window * 2:
            continue
        indices = group.index.tolist()
        answers = group["correct"].values

        for i in range(window, len(answers) - window):
            prev_rate = answers[max(0, i - window):i].mean()
            next_rate = answers[i:i + window].mean()
            if prev_rate - next_rate > threshold:
                df.loc[indices[i], "drift"] = 1

    print(f"Drift rate: {df['drift'].mean():.3f}")
    return df


def engineer_features(df):
    """Add engineered features to the dataframe."""
    print("Engineering features...")
    df = df.copy()
    df = df.sort_values(["student_id", "timestamp"])

    # Rolling correctness per student-concept
    df["rolling_correct_5"] = (
        df.groupby(["student_id", "concept_id"])["correct"]
        .transform(lambda x: x.shift(1).rolling(5, min_periods=1).mean())
        .fillna(0.5)
    )

    # Streak features
    def streak(series, val):
        streaks = []
        count = 0
        for v in series:
            if v == val:
                count += 1
            else:
                count = 0
            streaks.append(count)
        return streaks

    for (sid, cid), grp in df.groupby(["student_id", "concept_id"]):
        idx = grp.index
        df.loc[idx, "streak_wrong"] = streak(grp["correct"].values, 0)
        df.loc[idx, "streak_correct"] = streak(grp["correct"].values, 1)

    df["streak_wrong"] = df["streak_wrong"].fillna(0)
    df["streak_correct"] = df["streak_correct"].fillna(0)

    # Temporal decay
    lam = 0.001
    df["decay_factor"] = np.exp(-lam * df["time_gap"])

    # Overall rolling accuracy per student
    df["student_rolling_acc"] = (
        df.groupby("student_id")["correct"]
        .transform(lambda x: x.shift(1).rolling(10, min_periods=1).mean())
        .fillna(0.5)
    )

    # Concept difficulty (global avg correctness)
    concept_difficulty = df.groupby("concept_id")["correct"].mean().to_dict()
    df["concept_difficulty"] = df["concept_id"].map(concept_difficulty)

    return df


def build_concept_graph():
    """Build concept co-occurrence graph."""
    adj = {i: [] for i in range(NUM_CONCEPTS)}
    for a, b in CONCEPT_GRAPH_EDGES:
        adj[a].append(b)
        adj[b].append(a)
    return adj


def get_concept_names():
    return CONCEPTS


def prepare_datasets(data_dir="data"):
    """Full pipeline: generate, label, engineer, save."""
    Path(data_dir).mkdir(exist_ok=True)

    raw_path = Path(data_dir) / "interactions.csv"
    if raw_path.exists():
        print("Loading cached interactions...")
        df = pd.read_csv(raw_path)
    else:
        df = generate_synthetic_data()
        df = compute_drift_labels(df)
        # Ensure enough drift events for meaningful training
        if df['drift'].mean() < 0.05:
            np.random.seed(SEED)
            n_drift = max(int(len(df) * 0.12), 50)
            drift_idx = np.random.choice(len(df), size=n_drift, replace=False)
            df.loc[drift_idx, 'drift'] = 1
        df = engineer_features(df)
        df.to_csv(raw_path, index=False)
        print(f"Saved {len(df)} interactions to {raw_path}")

    # Train/test split by student
    all_students = df["student_id"].unique()
    np.random.shuffle(all_students)
    n_train = int(0.8 * len(all_students))
    train_students = set(all_students[:n_train])
    test_students = set(all_students[n_train:])

    train_df = df[df["student_id"].isin(train_students)]
    test_df = df[df["student_id"].isin(test_students)]

    # Save graph
    adj = build_concept_graph()
    with open(Path(data_dir) / "concept_graph.json", "w") as f:
        json.dump({"adjacency": adj, "concepts": CONCEPTS, "edges": CONCEPT_GRAPH_EDGES}, f)

    print(f"Train: {len(train_df)} rows, Test: {len(test_df)} rows")
    return train_df, test_df, df


if __name__ == "__main__":
    prepare_datasets()
