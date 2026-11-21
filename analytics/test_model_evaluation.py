import unittest

import numpy as np

from model_evaluation import evaluate_model, majority_baseline, program_features, program_totals


class ModelEvaluationTests(unittest.TestCase):
    def test_program_features_exclude_the_training_alumnus(self):
        employed = ("Program A", True, 5, True, 1)
        unemployed = ("Program A", False, None, False, 1)
        totals = program_totals([employed, unemployed])
        self.assertEqual(program_features(totals, "Program A", omit=employed), [0, 0])
        self.assertEqual(program_features(totals, "Program A", omit=unemployed), [1, 1])
        self.assertEqual(program_features(totals, "Other program"), [0, 0])

    def test_small_cohort_returns_no_metrics(self):
        rows = [("Program A", True, 5, True, 1)]
        model, _, _, diagnostics = evaluate_model(rows)
        self.assertIsNone(model)
        self.assertEqual(diagnostics["status"], "insufficient_data")
        self.assertNotIn("f1_score", diagnostics)
        self.assertEqual(diagnostics["synthetic_samples"], 0)
        self.assertEqual(diagnostics["outcome_counts"], {"in_field": 1, "other": 0})
        self.assertEqual(diagnostics["minimum_records_per_outcome"], 7)

    def test_holdout_and_training_counts_use_only_supplied_observations(self):
        rows = [("Program A", True, 5, True, 1)] * 10
        rows += [("Program B", False, None, False, 1)] * 10
        _, _, _, diagnostics = evaluate_model(rows, registry_count=25)
        self.assertEqual(diagnostics["status"], "evaluated")
        self.assertEqual(diagnostics["train_samples"], 16)
        self.assertEqual(diagnostics["test_samples"], 4)
        self.assertEqual(diagnostics["registry_samples"], 25)
        self.assertEqual(diagnostics["holdout_baseline"]["accuracy"], 50.0)
        self.assertEqual(diagnostics["synthetic_samples"], 0)
        self.assertEqual(sum(map(sum, diagnostics["confusion_matrix"])), 4)

    def test_baseline_uses_training_majority_even_when_holdout_majority_differs(self):
        self.assertEqual(majority_baseline(np.array([1, 1, 0]), np.array([0, 0, 1])),
                         {"outcome": "in_field", "correct": 1})


if __name__ == "__main__":
    unittest.main()
