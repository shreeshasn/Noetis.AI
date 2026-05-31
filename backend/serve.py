"""
Noetis.AI - FastAPI Backend Server
"""
import os, sys, json, random
import numpy as np, pandas as pd
from pathlib import Path
from typing import Optional, Dict, Any
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn, io

sys.path.insert(0, os.path.dirname(__file__))

from services.drift_engine import DriftEngine
from data.data_pipeline import prepare_datasets, CONCEPTS, NUM_CONCEPTS

app = FastAPI(title="Noetis.AI API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

engine = DriftEngine(models_dir="models", data_dir="data")
student_data_cache: Dict[int, pd.DataFrame] = {}
FULL_DF = None


def get_full_df():
    global FULL_DF
    if FULL_DF is None:
        for p in ["data/interactions.csv", "data/interactions.parquet"]:
            if Path(p).exists():
                FULL_DF = pd.read_csv(p) if p.endswith(".csv") else pd.read_parquet(p)
                break
        if FULL_DF is None:
            _, _, FULL_DF = prepare_datasets("data")
    return FULL_DF


def ensure_engine():
    if not engine._loaded:
        engine.load()


class SimulationRequest(BaseModel):
    student_id: int
    modifications: Dict[str, Dict[str, Any]]


class TutorRequest(BaseModel):
    student_id: int
    concept_id: Optional[int] = None
    question: Optional[str] = None


@app.on_event("startup")
async def startup_event():
    ensure_engine()
    try:
        df = get_full_df()
        for sid in df["student_id"].unique()[:30]:
            student_data_cache[int(sid)] = df[df["student_id"] == sid].copy()
    except Exception as e:
        print(f"Warning: {e}")


@app.get("/")
def root():
    return {"name": "Noetis.AI", "version": "1.0.0", "status": "running"}


@app.get("/health")
def health():
    return {"status": "ok", "engine_loaded": engine._loaded}


@app.get("/students")
def list_students(limit: int = 80):
    try:
        df = get_full_df()
        students = []
        for sid in df["student_id"].unique()[:limit]:
            sdf = df[df["student_id"] == sid]
            drift_count = int(sdf["drift"].sum()) if "drift" in sdf else 0
            students.append({
                "student_id": int(sid),
                "total_interactions": len(sdf),
                "concepts_seen": int(sdf["concept_id"].nunique()),
                "overall_accuracy": round(float(sdf["correct"].mean()), 3),
                "drift_events": drift_count,
                "risk_level": "high" if drift_count > 5 else "medium" if drift_count > 1 else "low"
            })
        return {"students": students, "total": len(students)}
    except Exception as e:
        raise HTTPException(500, str(e))


@app.get("/student/{student_id}")
def get_student_analysis(student_id: int):
    try:
        ensure_engine()
        if student_id not in student_data_cache:
            df = get_full_df()
            sdf = df[df["student_id"] == student_id]
            if len(sdf) == 0:
                raise HTTPException(404, f"Student {student_id} not found")
            student_data_cache[student_id] = sdf.copy()
        result = engine.analyze_student(student_data_cache[student_id])
        result["student_id"] = student_id
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/simulate")
def simulate(request: SimulationRequest):
    try:
        ensure_engine()
        if request.student_id not in student_data_cache:
            df = get_full_df()
            sdf = df[df["student_id"] == request.student_id]
            if len(sdf) == 0:
                raise HTTPException(404, f"Student {request.student_id} not found")
            student_data_cache[request.student_id] = sdf.copy()
        sdf = student_data_cache[request.student_id]
        result = engine.simulate(sdf, request.modifications)
        result["student_id"] = request.student_id
        result["simulation"] = True
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/tutor")
async def ai_tutor(request: TutorRequest):
    try:
        ensure_engine()
        if request.student_id not in student_data_cache:
            df = get_full_df()
            sdf = df[df["student_id"] == request.student_id]
            if len(sdf) == 0:
                raise HTTPException(404, f"Student {request.student_id} not found")
            student_data_cache[request.student_id] = sdf.copy()

        result = engine.analyze_student(student_data_cache[request.student_id])
        concepts = result["concepts"]
        overall = result["overall"]
        question = (request.question or "").strip().lower()

        try:
            import openai
            api_key = os.getenv("OPENAI_API_KEY", "")
            if not api_key:
                raise ValueError("no key")
            cid = request.concept_id
            if cid is not None and cid in concepts:
                c = concepts[cid]
                ctx = (f"Student #{request.student_id} | Concept: {c['concept_name']} | "
                       f"Accuracy: {(c['accuracy'] or 0)*100:.0f}% | Recent: {(c['recent_accuracy'] or 0)*100:.0f}% | "
                       f"Drift Risk: {c['drift_prob']*100:.0f}% | Status: {c['status']} | "
                       f"Wrong streak: {c['streak_wrong']} | Attempts: {c['attempts']} | "
                       f"SHAP: {json.dumps(c['shap_values'])}")
            else:
                top = [c['concept_name'] for c in concepts.values() if c['status'] == 'drifting'][:3]
                ctx = (f"Student #{request.student_id} | Accuracy: {overall['overall_accuracy']*100:.0f}% | "
                       f"Drift alerts: {overall['drift_alerts']} | Mastered: {overall['mastered']} | "
                       f"Drifting concepts: {top}")
            client = openai.OpenAI(api_key=api_key)
            resp = client.chat.completions.create(
                model="gpt-4", max_tokens=220,
                messages=[
                    {"role": "system", "content": "You are Noetis, an educational AI tutor. Give concise 2-3 sentence advice for educators. Always start with 'Noetis suggests:'."},
                    {"role": "user", "content": f"Context: {ctx}\nQuestion: {request.question or 'Give an overall assessment.'}"}
                ]
            )
            explanation = resp.choices[0].message.content
        except Exception:
            explanation = _rule_based(concepts, overall, request.concept_id, question)

        return {"explanation": explanation, "student_id": request.student_id, "concept_id": request.concept_id}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


def _rule_based(concepts, overall, concept_id, question=""):
    """Question-aware rule-based explanations."""
    q = question.lower()

    # Determine what the question is asking about
    asking_why    = any(w in q for w in ["why", "reason", "cause", "because"])
    asking_what   = any(w in q for w in ["what", "which", "topic", "concept", "review"])
    asking_how    = any(w in q for w in ["how", "improve", "fix", "help", "better"])
    asking_sum    = any(w in q for w in ["summar", "overview", "overall", "status", "assess"])
    asking_next   = any(w in q for w in ["next", "suggest", "recommend", "plan", "step"])

    drifting = [c for c in concepts.values() if c["status"] == "drifting"]
    at_risk  = [c for c in concepts.values() if c["status"] == "at_risk"]
    mastered = [c for c in concepts.values() if c["status"] == "mastered"]
    acc_pct  = overall["overall_accuracy"] * 100

    # Concept-specific answer
    if concept_id is not None and concept_id in concepts:
        c    = concepts[concept_id]
        name = c["concept_name"]
        dp   = c["drift_prob"] * 100
        ap   = (c["accuracy"] or 0) * 100
        rp   = (c["recent_accuracy"] or 0) * 100
        sw   = c["streak_wrong"]
        top_shap = sorted(c.get("shap_values", {}).items(), key=lambda x: abs(x[1]), reverse=True)
        top_feature = top_shap[0][0].replace("_", " ") if top_shap else "recent performance"

        if asking_why or "risk" in q or "drift" in q:
            if c["status"] == "drifting":
                return (f"Noetis suggests: ⚠️ {name} is drifting because the primary driver is **{top_feature}** "
                        f"— the student has {sw} consecutive wrong answers and recent accuracy dropped to {rp:.0f}% "
                        f"from a prior {ap:.0f}%. This pattern signals active knowledge decay, not random error.")
            elif c["status"] == "at_risk":
                return (f"Noetis suggests: 🔶 {name} is at risk ({dp:.0f}% drift probability) because {top_feature} "
                        f"is trending downward. Recent accuracy ({rp:.0f}%) is lagging behind overall accuracy ({ap:.0f}%). "
                        f"Early intervention now can prevent full drift.")
            else:
                return (f"Noetis suggests: ✅ {name} is not at significant drift risk (probability {dp:.0f}%). "
                        f"The student has maintained {ap:.0f}% accuracy. Key stabilizer: consistent {top_feature}.")

        elif asking_how or asking_next:
            if c["status"] in ("drifting", "at_risk"):
                return (f"Noetis suggests: 🔧 To improve {name} (currently {ap:.0f}% acc, {dp:.0f}% risk): "
                        f"assign 5–10 targeted practice problems focusing on foundational principles, "
                        f"review the last {sw} wrong answers for systematic errors, and schedule a follow-up "
                        f"check-in after the next session to track recovery.")
            else:
                return (f"Noetis suggests: ✅ {name} is stable at {ap:.0f}% accuracy. "
                        f"To maintain mastery, gradually increase difficulty and introduce related concepts. "
                        f"Spaced repetition every few sessions will reinforce long-term retention.")

        elif asking_what:
            return (f"Noetis suggests: 📊 For {name} — accuracy is {ap:.0f}% overall, {rp:.0f}% recently, "
                    f"drift risk is {dp:.0f}%, status is **{c['status']}**, "
                    f"and the student has attempted it {c['attempts']} times. "
                    f"Wrong streak: {sw}. Top influencing factor: {top_feature}.")

        else:
            # Default concept summary
            status_emoji = {"drifting": "⚠️", "at_risk": "🔶", "mastered": "✅", "learning": "📚", "unseen": "⬜"}.get(c["status"], "📊")
            return (f"Noetis suggests: {status_emoji} {name} has a drift risk of {dp:.0f}% "
                    f"with {ap:.0f}% overall and {rp:.0f}% recent accuracy. "
                    f"Status: **{c['status']}**. "
                    + (f"Recommend immediate review — wrong streak is {sw}." if sw > 2 else "Performance is trending acceptably."))

    # Global overview answers
    drift_names   = ", ".join(c["concept_name"] for c in drifting[:3]) or "none"
    risk_names    = ", ".join(c["concept_name"] for c in at_risk[:3]) or "none"
    mastered_names = ", ".join(c["concept_name"] for c in mastered[:3]) or "none"

    if asking_why or "drift" in q:
        if drifting:
            top_c = drifting[0]
            sw = top_c.get("streak_wrong", 0)
            return (f"Noetis suggests: ⚠️ Drift is occurring primarily in **{drift_names}**. "
                    f"The most critical is {top_c['concept_name']} where wrong streak is {sw} "
                    f"and recent accuracy is {(top_c.get('recent_accuracy') or 0)*100:.0f}%. "
                    f"Overall accuracy of {acc_pct:.0f}% suggests selective weakness, not global struggle.")
        else:
            return (f"Noetis suggests: ✅ No active drift detected. "
                    f"At {acc_pct:.0f}% overall accuracy, the student is performing well across all concepts. "
                    f"Monitor {risk_names if at_risk else 'all concepts'} for early warning signs.")

    elif asking_what or "review" in q:
        if drifting or at_risk:
            priority = (drifting + at_risk)[:3]
            names = ", ".join(c["concept_name"] for c in priority)
            return (f"Noetis suggests: 📋 Priority review topics are **{names}**. "
                    f"These {len(priority)} concept(s) show declining performance patterns. "
                    f"Focus review sessions on these before moving to new material.")
        else:
            return (f"Noetis suggests: ✅ No urgent review needed. "
                    f"The student has mastered {len(mastered)} concepts. "
                    f"Consider enrichment or advancing to the next difficulty tier.")

    elif asking_how or asking_next:
        if drifting:
            return (f"Noetis suggests: 🔧 Immediate action: schedule targeted review of {drift_names}. "
                    f"Use spaced-repetition exercises for these topics over the next 3 sessions. "
                    f"Once accuracy recovers above 70%, re-assess and move to at-risk topics: {risk_names}.")
        else:
            return (f"Noetis suggests: 📈 The student is on a stable trajectory at {acc_pct:.0f}% accuracy. "
                    f"Next steps: advance difficulty in mastered areas ({mastered_names}), "
                    f"and monitor {risk_names if at_risk else 'progress'} in upcoming sessions.")

    elif asking_sum or not q:
        drift_icon = "🔴" if drifting else "🟡" if at_risk else "🟢"
        return (f"Noetis suggests: {drift_icon} Student overview — overall accuracy: {acc_pct:.0f}%, "
                f"active drifts: {len(drifting)} ({drift_names}), "
                f"at-risk concepts: {len(at_risk)} ({risk_names}), "
                f"mastered: {len(mastered)}. "
                + ("Immediate review recommended." if drifting else "Trajectory is stable."))

    else:
        return (f"Noetis suggests: 📊 Student accuracy is {acc_pct:.0f}% across {overall['total_attempts']} attempts. "
                f"Drifting: {drift_names}. At risk: {risk_names}. Mastered: {len(mastered)} concepts. "
                + ("Intervention recommended for drifting topics." if drifting else "No critical issues detected."))


@app.get("/graph")
def get_concept_graph():
    try:
        ensure_engine()
        return engine.get_graph()
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/upload")
async def upload_student_data(file: UploadFile = File(...)):
    try:
        content = await file.read()
        df = pd.read_csv(io.StringIO(content.decode("utf-8")))
        required = ["timestamp", "concept_id", "correct"]
        missing = [c for c in required if c not in df.columns]
        if missing:
            raise HTTPException(400, f"Missing columns: {missing}")
        temp_id = 99999
        df["student_id"] = temp_id
        df["concept_id"] = df["concept_id"].clip(0, NUM_CONCEPTS - 1).astype(int)
        if "concept_name" not in df.columns:
            df["concept_name"] = df["concept_id"].apply(
                lambda x: CONCEPTS[int(x)] if int(x) < len(CONCEPTS) else f"Concept_{x}")
        for col, default in [("elapsed_time", 60), ("time_gap", 300),
                             ("rolling_correct_5", 0.5), ("streak_wrong", 0),
                             ("streak_correct", 0), ("decay_factor", 0.7),
                             ("student_rolling_acc", 0.5), ("concept_difficulty", 0.5), ("drift", 0)]:
            if col not in df.columns:
                df[col] = default
        student_data_cache[temp_id] = df
        return {"student_id": temp_id, "rows": len(df), "status": "loaded",
                "display_id": "UPLOAD"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@app.get("/demo")
def get_demo_data():
    try:
        ensure_engine()
        df = get_full_df()
        drift_counts = df.groupby("student_id")["drift"].sum()
        interesting = drift_counts[drift_counts > 3].index
        if len(interesting) == 0:
            interesting = df["student_id"].unique()[:5]
        demo_id = int(random.choice(interesting[:10]))
        sdf = df[df["student_id"] == demo_id].copy()
        student_data_cache[demo_id] = sdf
        result = engine.analyze_student(sdf)
        result["student_id"] = demo_id
        return result
    except Exception as e:
        raise HTTPException(500, str(e))


if __name__ == "__main__":
    uvicorn.run("serve:app", host="0.0.0.0", port=8000, reload=False)
