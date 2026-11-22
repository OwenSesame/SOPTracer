import unittest

from career_alignment import alignment_score, competency_evidence, course_relationship, normalize_name, pathway_guidance, suggested_steps


class CareerAlignmentTests(unittest.TestCase):
    def test_basic_computer_is_not_a_drafting_course_or_alias(self):
        courses = {normalize_name(' Basic   Computer ')}
        drafting = {'sop_track': 'BASIC COMPUTER AIDED DESIGN W/ DRAFTING'}
        office = {'sop_track': 'BASIC COMPUTER'}

        self.assertEqual(course_relationship(drafting, {}, courses), (set(), False))
        self.assertEqual(course_relationship(office, {}, courses), (courses, False))
        self.assertEqual(course_relationship(drafting, {'allied_tracks': ['BASIC COMPUTER']}, courses), (set(), True))

    def test_evidence_does_not_promote_similarity_or_self_report_to_curriculum(self):
        skill = 'Office tools'
        self.assertEqual(competency_evidence(skill, 0.8, set(), set())[0], 'semantic')
        self.assertEqual(competency_evidence(skill, 0.8, set(), {normalize_name(skill)})[0], 'reported')
        self.assertEqual(competency_evidence(skill, 0.2, {normalize_name(skill)}, set())[0], 'curriculum')

    def test_guidance_prefers_curriculum_and_suggests_a_skill_from_the_role_gaps(self):
        matches = [
            {"competency": "Spreadsheets", "evidence_source": "curriculum",
             "tier_badge": "Mapped curriculum", "affinity_score": 35},
            {"competency": "Project scheduling", "evidence_source": "semantic",
             "tier_badge": "Strong text similarity", "affinity_score": 80}
        ]
        gaps = [
            {"competency": "Mail merge", "affinity_score": 12},
            {"competency": "Spreadsheet lookups", "affinity_score": 30}
        ]

        self.assertEqual(pathway_guidance(matches, gaps), {
            "evidence": {"competency": "Spreadsheets", "source": "curriculum", "label": "Mapped curriculum"},
            "next_step": {"kind": "build", "competency": "Spreadsheet lookups"}
        })
        self.assertEqual(pathway_guidance(matches, [])["next_step"], {
            "kind": "practice", "competency": "Spreadsheets"
        })
        self.assertEqual(pathway_guidance(matches[1:], [])["evidence"]["source"], "semantic")

    def test_reported_certification_bonus_is_the_amount_added_to_the_score(self):
        self.assertEqual(alignment_score(4, 0, 4, True, False, False), (88.0, 0.0))
        self.assertEqual(alignment_score(4, 0, 4, True, False, True), (95.0, 7.0))
        self.assertEqual(alignment_score(0, 0, 4, True, False, True), (0.0, 0.0))

    def test_suggested_steps_use_the_selected_roles_evidence(self):
        role = {"id": "software_dev"}
        matches = [{
            "competency": "Software testing", "evidence_source": "curriculum",
            "tier_badge": "Mapped curriculum", "affinity_score": 80
        }]
        gaps = [{"competency": "Database design", "affinity_score": 33}]

        practice_first = suggested_steps(role, matches, gaps)
        portfolio_first = suggested_steps(role, matches, [])
        self.assertEqual(len(practice_first), 3)
        self.assertIn("Database design", practice_first[0]["text"])
        self.assertIn("portfolio", practice_first[1]["text"])
        self.assertIn("Software testing", portfolio_first[0]["text"])
        self.assertIn("walkthrough", portfolio_first[2]["text"])
        self.assertEqual(suggested_steps(role, [], gaps), [])


if __name__ == '__main__':
    unittest.main()
