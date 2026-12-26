const express = require("express");

const {
    createPost,
    getPosts,
    toggleLike,
    addComment
} = require("../controllers/postController");

const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

// Public feed
router.get("/", getPosts);

// Protected actions
router.post("/", protect, upload.single("image"), createPost);
router.put("/:postId/like", protect, toggleLike);
router.post("/:postId/comments", protect, addComment);

module.exports = router;