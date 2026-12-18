import { Router } from "express";
import { createProfile, listProfiles, listReviews, listPracticeSets } from "../controllers/profiles.js";

const router = Router();
router.post("/", createProfile);
router.get("/", listProfiles);
router.get("/:id/reviews", listReviews);
router.get("/:id/practice-sets", listPracticeSets);

export default router;
