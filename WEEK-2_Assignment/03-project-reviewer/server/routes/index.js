import { Router } from "express";
import { createRubric, listRubrics } from "../controllers/rubrics.js";
import { createSubmission, listSubmissions, listReviews } from "../controllers/submissions.js";
import { generateReview, approveReview } from "../controllers/reviews.js";

const router = Router();
router.post("/rubrics", createRubric);
router.get("/rubrics", listRubrics);
router.post("/submissions", createSubmission);
router.get("/submissions", listSubmissions);
router.post("/submissions/:id/reviews", generateReview);
router.get("/submissions/:id/reviews", listReviews);
router.patch("/reviews/:id/approve", approveReview);

export default router;
