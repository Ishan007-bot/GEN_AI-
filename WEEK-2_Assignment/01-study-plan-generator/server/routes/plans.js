import {Router} from "express";
import {listPlans,getPlan,createPlan,updatePlan,deletePlan} from "../controllers/plans.js";
import {generatePlan,previewPlan,confirmPlan} from "../controllers/ai.js";
const router=Router();
router.post("/generate",generatePlan);
// Preview never writes; confirm saves a student-approved draft without calling Gemini.
router.post("/preview",previewPlan);
router.post("/confirm",confirmPlan);
router.route("/").get(listPlans).post(createPlan);
router.route("/:id").get(getPlan)
.patch(updatePlan)
.delete(deletePlan);
export default router;
