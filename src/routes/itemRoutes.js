const router = require("express").Router();
const controller = require("../controllers/itemController");
const upload = require("../middlewares/upload");

router.get("/", controller.getAll);
router.get("/:id", controller.getOne);
router.post("/", upload.single("file"), controller.create);
router.put("/:id", upload.single("file"), controller.update);
router.patch("/:id/like", controller.like);
router.delete("/:id", controller.remove);

module.exports = router;
