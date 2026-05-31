<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=12,20,24&height=140&section=header&text=NOETIS.AI&fontSize=56&fontColor=ffffff&fontAlignY=55&animation=fadeIn&desc=Cognitive+Drift+Intelligence+Platform&descSize=17&descAlignY=82&descColor=aaaaee" width="100%"/>

<br/>

[![Typing SVG](https://readme-typing-svg.demolab.com?font=JetBrains+Mono&size=15&duration=2800&pause=900&color=4F7CFF&center=true&vCenter=true&width=700&lines=Detect+when+student+understanding+decays+in+real-time.;Transformer+%2B+GNN+%2B+XGBoost+%2B+SHAP+%E2%80%94+all+in+one+pipeline.;6+dashboard+pages.+Multi-model+inference.+AI+Tutor.;What-If+Simulator.+SHAP+Attribution.+Concept+Graph.;Built+on+EdNet+%E2%80%94+131M%2B+real+student+interactions.)](https://git.io/typing-svg)

<br/>

[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.x-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![XGBoost](https://img.shields.io/badge/XGBoost-2.0-189BFF?style=for-the-badge&logo=xgboost&logoColor=white)](https://xgboost.readthedocs.io)
[![License](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](LICENSE)

<br/>

**[🚀 Quick Start](#getting-started)** · **[🏗 Architecture](#architecture)** · **[📡 API Reference](#api-reference)** · **[📁 Folder Structure](#folder-structure)** · **[🔬 Models](#ml-models)**

<br/>

> **Noetis.AI** goes beyond predicting test scores — it traces *how* each student's conceptual understanding evolves over time, flags the exact moment knowledge starts to decay, and delivers instant natural-language explanations that educators can act on.

</div>

---

## Table of Contents

- [What It Does](#what-it-does)
- [Feature Breakdown](#feature-breakdown)
- [Architecture](#architecture)
- [ML Models](#ml-models)
- [Dataset](#dataset)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Folder Structure](#folder-structure)
- [API Reference](#api-reference)
- [Pages & UI](#pages--ui)
- [Configuration](#configuration)
- [Evaluation & Metrics](#evaluation--metrics)
- [Ethical Considerations](#ethical-considerations)
- [References](#references)

---

## What It Does

Traditional educational AI predicts whether a student will answer the *next* question correctly. **Noetis.AI solves a harder problem**: detecting when a student's *understanding of an entire concept* is decaying — and explaining why.

<details>
<summary><strong>🎯 The core problem: Cognitive Drift</strong></summary>

<br/>

**Cognitive Drift** is the phenomenon where a student's conceptual understanding changes — often decays or misconstrues — over time. A student may answer recursion questions correctly on Tuesday, but by Thursday show a systematic pattern of failure that signals the underlying mental model has broken down.

Standard KT (Knowledge Tracing) models like DKT or SAKT predict *next-answer correctness* — a per-question binary signal. They cannot detect:

- Sustained decay across a concept's question history
- The *reason* for the decay (wrong streak? time gap? related concept weakness?)
- How fixing a specific answer pattern would change future risk
- Which concepts are structurally linked and might co-drift

Noetis.AI addresses all of these.

</details>

<details>
<summary><strong>📊 Research Questions Addressed</strong></summary>

<br/>

| # | Question | How Noetis.AI answers it |
|---|---|---|
| RQ1 | How do we define and label "cognitive drift" from interaction logs? | Rolling-window accuracy drop (threshold θ) over concept-specific answer sequences |
| RQ2 | Can temporal + relational models jointly predict drift events? | Transformer embeddings + GraphSAGE node features fed into XGBoost classifier |
| RQ3 | How do we make drift predictions interpretable to educators? | SHAP attribution, attention visualization, rule-aware AI tutor, what-if simulator |

</details>

---

## Feature Breakdown

<details>
<summary><strong>⚡ All features (click to expand)</strong></summary>

<br/>

| Feature | Description |
|---|---|
| 🧠 **Drift Detection** | XGBoost classifier combining Transformer hidden states, GNN node embeddings, and 8 engineered temporal features |
| ◉ **Concept Graph** | D3.js force-directed graph — 30 nodes, 27 edges, pulsing drift alerts, zoom/drag, per-node SHAP panel |
| ▤ **Timeline Heatmap** | Correctness × time matrix per concept — red cells = drift events, hover for exact stats |
| ⚡ **What-If Simulator** | Mark answers as correct/wrong, recompute rolling features, and see live before/after drift score changes |
| ✦ **AI Tutor** | Question-aware natural language engine (6 intent categories) with GPT-4 API + rule-based fallback |
| ◈ **Statistics** | 4 charts: accuracy over time (line), per-concept accuracy (bar), drift risk distribution (bar), attempts vs. accuracy (scatter) |
| 🌗 **Theme Toggle** | Academic light / dark modes with CSS variable swap, persisted to localStorage |
| ↑ **CSV Upload** | Upload any interaction log (`timestamp, concept_id, correct`) and get a full analysis instantly |
| 🔗 **6 Routed Pages** | `/overview`, `/graph`, `/timeline`, `/simulation`, `/explanation`, `/statistics` — all with deep links |
| 📊 **SHAP Waterfall** | Per-concept feature attribution showing exactly which signals are driving drift risk up or down |
| 🎯 **Concept Radar** | Accuracy vs. Drift Risk across all seen concepts — large, labelled, with dual-series legend |

</details>

---

## Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         NOETIS.AI PIPELINE                          │
│                                                                     │
│  EdNet Interactions (131M+ rows)                                    │
│         │                                                           │
│         ▼                                                           │
│  ┌─────────────────────────────────────────────┐                    │
│  │         Data Ingestion & Preprocessing       │                   │
│  │  • Merge logs + content → correctness flags  │                   │
│  │  • Session segmentation by solving_id        │                   │
│  │  • Concept extraction from tag lists         │                   │
│  │  • Drift labeling: rolling window θ drop     │                   │
│  └──────────────────────┬──────────────────────┘                    │
│                         │                                           │
│              ┌──────────┴──────────┐                                │
│              ▼                     ▼                                │
│  ┌─────────────────┐   ┌───────────────────────┐                    │
│  │  Sequence Model  │   │   Concept Graph GNN    │                  │
│  │  (Transformer)   │   │   (GraphSAGE, 2-layer) │                  │
│  │                  │   │                        │                  │
│  │  Input: concept  │   │  Nodes: 30 concepts    │                  │ 
│  │  IDs + correct   │   │  Edges: co-occurrence  │                  │
│  │  flags + Δt      │   │  Features: per-student │                  │
│  │                  │   │  mastery vectors       │                  │
│  │  Output: 48-dim  │   │  Output: 16-dim node   │                  │
│  │  hidden states   │   │  embeddings            │                  │
│  └────────┬─────────┘   └───────────┬───────────┘                   │
│           │                         │                               │
│           └──────────┬──────────────┘                               │
│                      │ + 8 engineered features                      │
│                      ▼                                              │
│           ┌─────────────────────────┐                               │
│           │   XGBoost Drift         │                               │
│           │   Classifier            │                               │
│           │   • 150 trees           │                               │
│           │   • Balanced weights    │                               │
│           │   • SHAP explainer      │                               │
│           │   Output: drift_prob    │                               │
│           └─────────────┬───────────┘                               │
│                         │                                           │
│              ┌──────────┴──────────┐                                │
│              ▼                     ▼                                │
│  ┌─────────────────────┐  ┌────────────────────┐                    │
│  │  Explainability     │  │  Drift Engine      │                    │
│  │  Service            │  │  (Orchestrator)    │                    │
│  │  • SHAP values      │  │  • Per-concept     │                    │
│  │  • AI Tutor (GPT/   │  │    risk scores     │                    │
│  │    rule-based)      │  │  • Timeline data   │                    │
│  │  • 6 intent types   │  │  • Simulation      │                    │
│  └─────────────────────┘  └────────────────────┘                    │   
│                         │                                           │
│                         ▼                                           │
│              ┌──────────────────────┐                               │
│              │   FastAPI REST API   │                               │
│              │   (serve.py)         │                               │
│              │   8 endpoints        │                               │
│              └──────────┬───────────┘                               │
│                         │                                           │
│                         ▼                                           │
│              ┌──────────────────────┐                               │
│              │   React Frontend     │                               │
│              │   6 routed pages     │                               │
│              │   D3 + Recharts      │                               │
│              │   Light/Dark theme   │                               │
│              └──────────────────────┘                               │
└─────────────────────────────────────────────────────────────────────┘
```

### Request Flow

```
User selects student
       │
       ▼
GET /student/{id}          ← React → FastAPI
       │
       ├── Load cached DataFrame
       │
       ├── Transformer.get_embeddings(sequence)     → 48-dim vector
       │
       ├── GNN.get_node_embeddings(concept_features) → 16-dim per node
       │
       ├── XGBoost.predict([base_feats + seq_emb + gnn_emb])
       │        └── per concept → drift_prob ∈ [0, 1]
       │
       ├── SHAP.explain(feature_vector)             → attribution dict
       │
       └── JSON response → React renders 6 views
```

### Simulation Flow

```
User marks concept C as "correct"
       │
       ▼
POST /simulate  { student_id, modifications: { C: {correct:1, streak_reset:true} } }
       │
       ├── Copy student DataFrame
       ├── Apply answer modifications
       ├── Recompute rolling_correct_5, student_rolling_acc
       ├── Recompute streak_wrong, streak_correct
       └── Re-run full inference pipeline → new drift scores
              │
              ▼
       Compare original vs. simulated drift_prob per concept
       Display Δ score (↓ improved / ↑ worsened) in UI
```

---

## ML Models

### 1. Transformer Knowledge Tracer

Inspired by [SAINT (Self-Attentive Knowledge Tracing)](https://arxiv.org/abs/2010.12042).

```
Architecture:
  concept_embed  → Embedding(30+1, 48)   [+1 for padding token]
  correct_embed  → Embedding(2, 48)
  time_proj      → Linear(1, 48)
  
  x = concept_embed + correct_embed + time_proj(log1p(Δt))
  
  TransformerEncoder:
    layers = 2
    nhead  = 4
    dim_feedforward = 192
    dropout = 0.1
    
  output_proj → Linear(48, 1) → BCEWithLogitsLoss

Training:
  Causal mask (no future leakage)
  CosineAnnealingLR, 5 epochs
  Batch size 24, sequences of length 30
```

**Why Transformer?** Captures long-range dependency — e.g., a concept seen 20 steps ago may explain current failure. Standard LSTMs decay over long sequences.

---

### 2. Concept Graph GNN (GraphSAGE)

```
Graph:
  Nodes = 30 concepts
  Edges = co-occurrence (concept pairs that appear together in questions)
  27 edges, covering major mathematical and CS concept relationships

Node Input Features (8-dim per concept, per student):
  [accuracy, recent_accuracy_5, n_attempts/20,
   streak_wrong/10, streak_correct/10,
   rolling_correct_5, decay_factor, concept_difficulty]

Architecture:
  GraphSAGELayer × 2
    in_dim  → hidden_dim (32) → out_dim (16)
    aggregation = mean(neighbor_embeddings)
    W · [self_feat ∥ mean_neighbor_feat]
    activation = ReLU + LayerNorm

Loss: Graph reconstruction (connected nodes → similar embeddings)
```

**Why GNN?** A weakness in Algebra predicts risk in Calculus (connected via edge). Mastery propagates through the concept graph so isolated low-data concepts still get informed embeddings.

---

### 3. XGBoost Drift Classifier

```
Input features (combined vector):
  ├── Engineered (8):
  │     rolling_correct_5, streak_wrong, streak_correct,
  │     decay_factor, student_rolling_acc, concept_difficulty,
  │     elapsed_time, time_gap
  │
  ├── Sequence embedding (16):   first 16 dims of Transformer hidden state
  │
  └── GNN embedding (16):        GraphSAGE node embedding for this concept

Hyperparameters:
  n_estimators    = 150
  max_depth       = 5
  learning_rate   = 0.08
  subsample       = 0.8
  colsample_bytree= 0.8
  scale_pos_weight= auto (handles ~8% drift rate imbalance)

Output:
  drift_prob ∈ [0, 1]  →  status threshold:
    > 0.70 → drifting
    > 0.40 → at_risk
    > 0.70 accuracy → mastered
    else   → learning

Explainability:
  shap.TreeExplainer → per-prediction SHAP values
  Top features surface in UI waterfall chart
```

**Why XGBoost?** Handles mixed-type features natively, trains in seconds, and `shap.TreeExplainer` gives exact (not approximate) SHAP values with zero overhead at inference time.

---

### Engineered Features

| Feature | Formula | Intuition |
|---|---|---|
| `rolling_correct_5` | mean(last 5 correct flags for this concept) | Immediate short-term accuracy |
| `streak_wrong` | consecutive wrong answers on concept | Burst error signal |
| `streak_correct` | consecutive correct answers | Stability signal |
| `decay_factor` | `exp(-0.001 × Δt)` | Forgetting curve proxy |
| `student_rolling_acc` | rolling mean across all concepts | Overall engagement level |
| `concept_difficulty` | global average correctness for concept | Adjusts for inherent topic hardness |
| `elapsed_time` | seconds spent on question | Slower = struggling |
| `time_gap` | seconds since previous interaction | Long gaps → retention decay |

---

## Dataset

### EdNet (CC BY-NC 4.0)

| Property | Value |
|---|---|
| Total interactions | 131,441,538 |
| Students | 784,309 |
| Questions | 13,169 |
| Lectures | 1,021 |
| Skill tags | 293 |
| Source | Santa AI tutoring platform, South Korea |
| License | CC BY-NC 4.0 — research use only |

**Structure used:**

```
EdNet-KT1/
  {user_id}.csv → timestamp, solving_id, question_id, user_answer, elapsed_time

EdNet-Content/
  questions.csv → question_id, correct_answer, tags (semicolon-separated)
```

**Synthetic data for demo:** The included dataset (`data/interactions.csv`) is a 12,740-row synthetic EdNet-style dataset with 120 students, 30 concepts, and realistic progressive drift patterns. Swap in real EdNet data for production use.

---

## Tech Stack

<div align="center">

[![Python](https://img.shields.io/badge/Python_3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![PyTorch](https://img.shields.io/badge/PyTorch-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![React](https://img.shields.io/badge/React_18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![D3.js](https://img.shields.io/badge/D3.js-F9A03C?style=for-the-badge&logo=d3dotjs&logoColor=white)](https://d3js.org)

[![XGBoost](https://img.shields.io/badge/XGBoost-189BFF?style=for-the-badge)](https://xgboost.readthedocs.io)
[![SHAP](https://img.shields.io/badge/SHAP-FF6B6B?style=for-the-badge)](https://shap.readthedocs.io)
[![Pandas](https://img.shields.io/badge/Pandas-150458?style=for-the-badge&logo=pandas&logoColor=white)](https://pandas.pydata.org)
[![NumPy](https://img.shields.io/badge/NumPy-013243?style=for-the-badge&logo=numpy&logoColor=white)](https://numpy.org)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docker.com)

</div>

| Layer | Technology | Purpose |
|---|---|---|
| API Server | FastAPI + Uvicorn | REST endpoints, CORS, file upload, async startup |
| Sequence Model | PyTorch Transformer | Causal knowledge tracing, hidden state extraction |
| Concept GNN | PyTorch (custom GraphSAGE) | Concept relationship propagation |
| Drift Classifier | XGBoost + SHAP | Drift probability + feature attribution |
| Data pipeline | Pandas + NumPy | Feature engineering, drift labeling, train/test split |
| Frontend | React 18 + React Router v6 | SPA with 6 routed pages |
| Graphs | D3.js v7 | Force-directed concept map |
| Charts | Recharts | Radar, Line, Bar, Scatter |
| Caching | Python dict (in-memory) | Student analysis cache, pre-warmed on startup |
| Containers | Docker + docker-compose | Backend + frontend isolated services |
| AI Tutor | OpenAI GPT-4 (+ rule-based fallback) | Natural language explanations |

---

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+
- npm 9+

### Option A — Standard (Recommended)

```bash
# 1. Clone
git clone https://github.com/yourusername/noetis-ai.git
cd noetis-ai

# 2. Backend — install deps and train models
cd backend
pip install -r requirements.txt

# Train all models (~3–5 min on CPU, models saved to models/)
python train_lite.py

# Start API server
python serve.py
# → http://localhost:8000
# → Swagger docs: http://localhost:8000/docs
```

```bash
# 3. Frontend — in a new terminal
cd frontend
npm install
npm start
# → http://localhost:3000
```

> **Models are pre-trained** in the zip download — skip `train_lite.py` if you have `models/` already.

---

### Option B — Docker (Full Stack)

```bash
# Build and start both services
docker-compose up --build

# Backend → http://localhost:8000
# Frontend → http://localhost:3000
```

---

### Option C — Backend only (API mode)

```bash
cd backend
pip install fastapi uvicorn pandas numpy scikit-learn xgboost shap torch joblib python-multipart
python serve.py
# Explore at http://localhost:8000/docs
```

---

### Environment Variables (Optional)

Create `backend/.env`:

```env
# Optional: enables GPT-4-powered AI Tutor
# Without this, Noetis uses a fully-capable rule-based engine (no API calls needed)
OPENAI_API_KEY=sk-...
```

---

## Folder Structure

```
noetis-ai/
│
├── README.md
├── docker-compose.yml               # Full-stack Docker orchestration
├── .env.example                     # Environment variable template
├── .gitignore
│
├── backend/
│   ├── serve.py                     # ★ FastAPI server — 8 REST endpoints
│   ├── train.py                     # Full training pipeline (all students)
│   ├── train_lite.py                # Lite training (quick setup, ~5 min)
│   ├── requirements.txt
│   ├── Dockerfile
│   │
│   ├── data/
│   │   ├── data_pipeline.py         # Data generation, drift labeling, feature engineering
│   │   ├── interactions.csv         # 12,740-row synthetic EdNet-style dataset (pre-generated)
│   │   └── concept_graph.json       # 30-node concept graph with 27 edges
│   │
│   ├── models/
│   │   ├── sequence_model.py        # Transformer knowledge tracer (PyTorch)
│   │   ├── gnn_model.py             # GraphSAGE concept GNN (PyTorch)
│   │   ├── drift_classifier.py      # XGBoost drift detector + SHAP explainer
│   │   │
│   │   ├── seq_model.pt             # ★ Pre-trained Transformer weights
│   │   ├── gnn_model.pt             # ★ Pre-trained GNN weights
│   │   └── xgb_drift.joblib         # ★ Pre-trained XGBoost model + SHAP explainer
│   │
│   └── services/
│       └── drift_engine.py          # ★ Orchestrator — runs full inference pipeline
│
├── frontend/
│   ├── package.json
│   ├── Dockerfile
│   │
│   └── src/
│       ├── index.js                 # React entry, ThemeProvider wrapper
│       ├── index.css                # Design system — CSS variables, light/dark tokens
│       ├── App.jsx                  # Router setup, student state, global layout
│       │
│       ├── components/
│       │   ├── Logo.jsx             # Animated SVG logo with gradient
│       │   └── Navbar.jsx           # Top nav + collapsible sidebar + student search
│       │
│       ├── pages/
│       │   ├── Landing.jsx          # Animated particle splash screen
│       │   ├── OverviewPage.jsx     # ★ Stat cards + large Radar + risk breakdown
│       │   ├── GraphPage.jsx        # ★ D3 force-directed concept map + detail panel
│       │   ├── TimelinePage.jsx     # ★ Full-screen concept × time heatmap
│       │   ├── SimulationPage.jsx   # ★ What-if scenario runner with Δ comparison
│       │   ├── ExplanationPage.jsx  # ★ AI Tutor chat + concept sidebar
│       │   └── StatisticsPage.jsx   # ★ 4 charts + SHAP detail table
│       │
│       └── utils/
│           ├── api.js               # Axios wrapper — all 8 backend endpoints
│           ├── theme.js             # Light/dark theme context + localStorage
│           └── useStudentData.js    # Shared data-fetching hook for all pages
│
├── notebooks/
│   └── exploration.ipynb            # EDA notebook — heatmaps, SHAP plots, eval charts
│
└── data/
    └── sample_upload.csv            # Example CSV format for the Upload feature
```

---

## API Reference

### Base URL
```
http://localhost:8000
```

Interactive docs available at `http://localhost:8000/docs` (Swagger UI).

---

### `GET /students`

List all available students with summary statistics.

**Query params**

| Param | Type | Default | Description |
|---|---|---|---|
| `limit` | int | 80 | Max students to return |

**Response `200`**
```json
{
  "students": [
    {
      "student_id": 42,
      "total_interactions": 134,
      "concepts_seen": 18,
      "overall_accuracy": 0.674,
      "drift_events": 7,
      "risk_level": "high"
    }
  ],
  "total": 80
}
```

---

### `GET /student/{student_id}`

Full cognitive drift analysis for a single student.

**Response `200`**
```json
{
  "student_id": 42,
  "overall": {
    "total_attempts": 134,
    "overall_accuracy": 0.674,
    "concepts_seen": 18,
    "drift_alerts": 2,
    "at_risk": 5,
    "mastered": 7
  },
  "concepts": {
    "10": {
      "concept_id": 10,
      "concept_name": "Recursion",
      "drift_prob": 0.823,
      "status": "drifting",
      "accuracy": 0.41,
      "recent_accuracy": 0.20,
      "streak_wrong": 4,
      "attempts": 22,
      "shap_values": {
        "streak_wrong": 0.245,
        "rolling_correct_5": -0.183,
        "decay_factor": 0.071,
        "student_rolling_acc": -0.048
      }
    }
  },
  "timeline": [
    {
      "concept_id": 10,
      "concept_name": "Recursion",
      "time_idx": 14,
      "correct": 0,
      "timestamp": 1600012800,
      "drift": 1
    }
  ],
  "graph": {
    "nodes": [{ "id": 10, "name": "Recursion" }],
    "edges": [{ "source": 10, "target": 11 }]
  }
}
```

---

### `POST /simulate`

Run a what-if scenario — modify answers and recompute drift scores.

**Request body**
```json
{
  "student_id": 42,
  "modifications": {
    "10": { "correct": 1, "streak_reset": true },
    "11": { "correct": 1 }
  }
}
```

**How it works internally:**
1. Copy student DataFrame
2. Apply `correct` overrides to matching concept rows
3. Recompute `rolling_correct_5`, `student_rolling_acc`, `streak_wrong`, `streak_correct`
4. Re-run full Transformer + GNN + XGBoost pipeline
5. Return updated analysis — compare `drift_prob` per concept to original

**Response** — same shape as `/student/{id}` with updated drift scores.

---

### `POST /tutor`

AI-powered natural language explanation, question-aware.

**Request body**
```json
{
  "student_id": 42,
  "concept_id": 10,
  "question": "Why is drift risk high?"
}
```

**Intent detection (rule-based fallback):**

| Question contains | Intent | Example response prefix |
|---|---|---|
| `why`, `reason`, `cause` | Root cause analysis | "Noetis suggests: ⚠️ Recursion is drifting because..." |
| `what`, `review`, `topics` | Topic identification | "Noetis suggests: 📋 Priority review topics are..." |
| `how`, `improve`, `fix` | Actionable advice | "Noetis suggests: 🔧 To improve Recursion..." |
| `summarize`, `overview` | Status summary | "Noetis suggests: 🟡 Student overview — accuracy:..." |
| `next`, `recommend` | Next steps | "Noetis suggests: 📈 Immediate action: schedule..." |

**Response `200`**
```json
{
  "explanation": "Noetis suggests: ⚠️ Recursion is drifting because the primary driver is **streak_wrong** — the student has 4 consecutive wrong answers and recent accuracy dropped to 20% from a prior 41%. This pattern signals active knowledge decay, not random error.",
  "student_id": 42,
  "concept_id": 10
}
```

---

### `POST /upload`

Upload a custom student interaction CSV.

**Multipart form field:** `file` (`.csv`)

**Required columns:**
```
timestamp    — Unix timestamp (integer)
concept_id   — Integer 0–29
correct      — 0 or 1
```

**Optional columns:** `elapsed_time`, `time_gap`, `concept_name`

**Response `200`**
```json
{
  "student_id": 99999,
  "rows": 20,
  "status": "loaded",
  "display_id": "UPLOAD"
}
```

After upload, call `/student/99999` for the full analysis.

---

### `GET /graph`

Returns the concept graph structure (nodes + edges) for D3 rendering.

---

### `GET /demo`

Returns a pre-selected student with interesting drift patterns — useful for demos without needing to pick a student manually.

---

### `GET /health`

Returns `{"status": "ok", "engine_loaded": true}` — used for health checks.

---

## Pages & UI

| Route | Page | What you see |
|---|---|---|
| `/overview` | **Overview** | 5 stat cards (accuracy, concepts, drifts, at-risk, mastered) + large concept radar chart + status distribution bars + top risk list |
| `/graph` | **Concept Map** | D3 force-directed graph with 30 nodes. Drifting nodes pulse red. Click node → SHAP panel. Zoom/drag supported. |
| `/timeline` | **Timeline** | Heatmap: rows = concepts, columns = time bins. Green = correct, red = wrong, bright red border = drift event. Click row = detail sidebar |
| `/simulation` | **Simulation** | Card grid of at-risk concepts. Toggle answers → Run → see Drift Alerts / At Risk / Accuracy before vs. after with ↓/↑ indicators |
| `/explanation` | **AI Tutor** | Left sidebar = concept list sorted by drift risk. Right = chat interface with 6 distinct quick-prompt buttons and full text input |
| `/statistics` | **Statistics** | (1) Accuracy over time line chart, (2) Per-concept accuracy grouped bar, (3) Drift risk horizontal bar, (4) Attempts vs. Accuracy bubble scatter + SHAP detail table |

---

## Configuration

### Backend

| Setting | Location | Default | Description |
|---|---|---|---|
| Drift window size | `data_pipeline.py` | `5` | Rolling window for drift detection |
| Drift threshold θ | `data_pipeline.py` | `0.25` | Accuracy drop to trigger drift label |
| Transformer embed dim | `train_lite.py` | `48` | Hidden dimension (must match saved `.pt`) |
| Transformer layers | `train_lite.py` | `2` | Encoder depth |
| XGBoost trees | `train_lite.py` | `150` | Estimators |
| GNN layers | `gnn_model.py` | `2` | GraphSAGE depth |
| Student cache size | `serve.py` | `30` pre-warmed | In-memory student DataFrame cache |
| Training data size | `train_lite.py` | `200` students | Override `dp.NUM_STUDENTS` |

### Frontend

| Setting | File | Default |
|---|---|---|
| API base URL | `utils/api.js` | `http://localhost:8000` |
| Theme default | `utils/theme.js` | `light` |
| Chart colors | `index.css` | CSS variables per status |
| Concepts shown in heatmap | `TimelinePage.jsx` | `22` max |

---

## Evaluation & Metrics

### Drift Detection

| Metric | Description |
|---|---|
| **ROC-AUC** | Ranking quality — how well the model separates drift from non-drift |
| **F1 Score** | Harmonic mean of precision/recall |
| **Precision** | Of flagged drifts, how many were real |
| **Recall** | Of real drifts, how many were caught |

### Validation Strategy

```
Split: by student ID (no data leakage)
  Train: 80% of students
  Test:  20% of students

Cross-validation: 3-fold stratified on drift labels

Class imbalance handling:
  scale_pos_weight = n_negative / n_positive  (~12x for 8% drift rate)
```

### Explainability Verification

SHAP values are verified against domain intuition:
- `streak_wrong` → should *increase* drift risk (positive SHAP)
- `rolling_correct_5` → should *decrease* drift risk (negative SHAP)
- `decay_factor` → lower decay (long gap since last practice) → higher risk

---

## Ethical Considerations

| Concern | Mitigation |
|---|---|
| **Assistive, not diagnostic** | All AI outputs are labelled as suggestions; system is positioned as educator aid |
| **Privacy** | No personal identifiers used; EdNet is fully anonymized |
| **Transparency** | Every prediction includes SHAP feature attributions |
| **Generalization bias** | Dataset is TOEIC-prep (South Korea); model should be retrained for different curricula |
| **Class sensitivity** | Drift labelling and model outputs use hedged language ("Noetis suggests", not "Student is failing") |
| **Hallucination prevention** | AI Tutor always receives grounded factual context (accuracy, streak, SHAP values) before generating response |
| **Fallback guarantee** | System functions fully without OpenAI API key — rule-based engine covers all 6 intent types |

---

## References

1. Choi et al. (2020) — *EdNet: A Large-Scale Hierarchical Dataset in Education* — [arXiv:1912.03072](https://arxiv.org/abs/1912.03072)
2. Piech et al. (2015) — *Deep Knowledge Tracing* — NeurIPS 2015
3. Pandey & Karypis — *Graph Neural Networks for Knowledge Tracing* — knowledge graph-based KT
4. Cheng et al. (2020) — *SAINT: Self-Attentive Knowledge Tracing* — ICML 2020 — [arXiv:2010.12042](https://arxiv.org/abs/2010.12042)
5. Lundberg & Lee (2017) — *A Unified Approach to Interpreting Model Predictions (SHAP)* — NeurIPS 2017
6. Hamilton et al. (2017) — *Inductive Representation Learning on Large Graphs (GraphSAGE)* — NeurIPS 2017

---

<div align="center">

**Coded for Cause ❤️**

[![EdNet](https://img.shields.io/badge/Dataset-EdNet-4f7cff?style=flat-square)](https://github.com/riiid/ednet)
[![License](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE)
[![CC BY-NC 4.0](https://img.shields.io/badge/Data_License-CC_BY--NC_4.0-orange?style=flat-square)](https://creativecommons.org/licenses/by-nc/4.0/)

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=12,20,24&height=80&section=footer" width="100%"/>

</div>