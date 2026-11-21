from collections import defaultdict
from datetime import datetime, timezone

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import StratifiedKFold, train_test_split


DEFAULT_WEIGHTS = np.array([0.40, 0.30, 0.20, 0.10])
MIN_RECORDS_PER_OUTCOME = 7
MODEL_PARAMETERS = {
    "n_estimators": 100,
    "max_depth": 4,
    "min_samples_split": 2,
    "class_weight": "balanced",
    "random_state": 42,
}


def load_observations(alumni_collection, program_collection):
    programs_by_alumni = defaultdict(list)
    programs = program_collection.find(
        {"isCompleted": {"$ne": False}},
        {"alumniId": 1, "programTaken": 1, "tesdaCertification": 1, "batchId": 1, "tracerSource": 1},
    ).sort([("addedAt", -1), ("_id", -1)])
    for program in programs:
        programs_by_alumni[program["alumniId"]].append(program)

    observations = []
    registry_count = 0
    for alumni in alumni_collection.find(
        {"approvalStatus": "approved"},
        {"employmentStatus": 1, "fieldRelevance": 1, "batchId": 1, "employmentSource": 1, "userType": 1},
    ):
        registry_count += 1
        if alumni.get("userType") == "present_taker":
            continue
        if not alumni.get("employmentSource") and (alumni.get("batchId") or alumni.get("employmentStatus") != "Employed"):
            continue
        programs = programs_by_alumni[alumni["_id"]]
        if not programs:
            continue
        status = alumni.get("employmentStatus")
        if status not in {"Employed", "Unemployed"}:
            continue
        employed = status == "Employed"
        relevance = alumni.get("fieldRelevance") if employed else None
        if employed and (not isinstance(relevance, (int, float)) or not 1 <= relevance <= 5):
            continue
        certificates = [
            str(program.get("tesdaCertification") or "").strip().lower()
            for program in programs
            if not program.get("batchId") or program.get("tracerSource") == "spreadsheet"
        ]
        certified = any(cert not in {"", "none", "n/a", "null", "unknown"} for cert in certificates)
        observations.append((programs[0]["programTaken"], employed, relevance, certified, len(programs)))
    return observations, registry_count


def program_totals(rows):
    totals = defaultdict(lambda: np.zeros(4))
    for program, employed, relevance, _, _ in rows:
        totals[program] += [1, int(employed), relevance or 0, int(relevance is not None)]
    return dict(totals)


def program_features(totals, program, omit=None):
    count, employed, relevance, responses = totals.get(program, (0, 0, 0, 0))
    if omit is not None:
        _, current_employed, current_relevance, _, _ = omit
        count -= 1
        employed -= int(current_employed)
        relevance -= current_relevance or 0
        responses -= int(current_relevance is not None)
    return [employed / count if count else 0, relevance / (5 * responses) if responses else 0]


def fit_model(rows, targets):
    totals = program_totals(rows)
    features = [program_features(totals, row[0], omit=row) + list(row[3:]) for row in rows]
    model = RandomForestClassifier(**MODEL_PARAMETERS).fit(features, targets)
    return model, totals


def predict(model, totals, rows):
    return model.predict([program_features(totals, row[0]) + list(row[3:]) for row in rows])


def majority_baseline(y_train, y_test):
    majority_class = int(np.bincount(y_train, minlength=2).argmax())
    return {
        "outcome": "in_field" if majority_class else "other",
        "correct": int(np.count_nonzero(y_test == majority_class)),
    }


def evaluate_model(rows, registry_count=None):
    targets = np.array([int(employed and relevance >= 3) for _, employed, relevance, _, _ in rows])
    counts = np.bincount(targets, minlength=2) if len(targets) else [0, 0]
    diagnostics = {
        "total_samples": len(rows),
        "registry_samples": registry_count,
        "real_samples": len(rows),
        "synthetic_samples": 0,
        "outcome_counts": {"in_field": int(counts[1]), "other": int(counts[0])},
        "minimum_records_per_outcome": MIN_RECORDS_PER_OUTCOME,
        "train_samples": 0,
        "test_samples": 0,
        "last_trained_at": None,
        "data_provenance": "Eligible historical alumni records from MongoDB",
        "target_kpi": "Reported employment with field relevance of 3 or higher",
    }
    if min(counts) < MIN_RECORDS_PER_OUTCOME:
        return None, {}, DEFAULT_WEIGHTS, {
            **diagnostics,
            "status": "insufficient_data",
            "reason": f"At least {MIN_RECORDS_PER_OUTCOME} eligible records in each outcome class are needed for the current split and cross-validation.",
        }

    train, test, y_train, y_test = train_test_split(
        rows, targets, test_size=0.20, random_state=42, stratify=targets,
    )
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    fold_scores = []
    for fit_idx, validation_idx in cv.split(train, y_train):
        fold_model, fold_totals = fit_model([train[i] for i in fit_idx], y_train[fit_idx])
        predicted = predict(fold_model, fold_totals, [train[i] for i in validation_idx])
        actual = y_train[validation_idx]
        fold_scores.append([accuracy_score(actual, predicted), f1_score(actual, predicted, zero_division=0)])

    model, totals = fit_model(train, y_train)
    predicted = predict(model, totals, test)
    baseline = majority_baseline(y_train, y_test)
    correct = int(np.count_nonzero(predicted == y_test))
    cv_accuracy, cv_f1 = np.mean(fold_scores, axis=0)
    importances = model.feature_importances_
    weights = 0.70 * importances + 0.30 * DEFAULT_WEIGHTS if importances.sum() else DEFAULT_WEIGHTS
    return model, totals, weights, {
        **diagnostics,
        "status": "evaluated",
        "train_samples": len(train),
        "test_samples": len(test),
        "last_trained_at": datetime.now(timezone.utc).isoformat(),
        "split_ratio": "80/20 stratified holdout",
        "validation_method": "5-fold stratified cross-validation on the training partition",
        "best_hyperparameters": MODEL_PARAMETERS,
        "cross_validated_accuracy": round(float(cv_accuracy) * 100, 2),
        "cross_validated_f1": round(float(cv_f1), 3),
        "test_accuracy": round(100 * correct / len(test), 2),
        "test_correct": correct,
        "holdout_baseline": {
            **baseline,
            "accuracy": round(100 * baseline["correct"] / len(test), 2),
            "model_difference_pp": round(100 * (correct - baseline["correct"]) / len(test), 2),
        },
        "f1_score": round(f1_score(y_test, predicted, zero_division=0), 3),
        "precision": round(precision_score(y_test, predicted, zero_division=0), 3),
        "recall": round(recall_score(y_test, predicted, zero_division=0), 3),
        "confusion_matrix": confusion_matrix(y_test, predicted, labels=[0, 1]).tolist(),
    }
