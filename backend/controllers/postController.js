const Post = require("../models/Post");
const User = require("../models/User");

// CREATE POST
const createPost = async (req, res) => {
    try {
        const { content } = req.body;

        if (!content?.trim() && !req.file) {
            return res.status(400).json({
                message: "A post must contain text or an image"
            });
        }

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const post = await Post.create({
            userId: user._id,
            username: user.username,
            content: content?.trim() || "",
            imageUrl: req.file
                ? `/uploads/${req.file.filename}`
                : ""
        });

        res.status(201).json({
            message: "Post created successfully",
            post
        });

    } catch (error) {
        console.error("Create post error:", error);

        res.status(500).json({
            message: "Could not create post"
        });
    }
};


// GET PUBLIC FEED
const getPosts = async (req, res) => {
    try {
        const posts = await Post.find()
            .sort({ createdAt: -1 })
            .limit(50);

        res.status(200).json({
            count: posts.length,
            posts
        });

    } catch (error) {
        console.error("Get posts error:", error);

        res.status(500).json({
            message: "Could not fetch posts"
        });
    }
};


// LIKE / UNLIKE POST
const toggleLike = async (req, res) => {
    try {
        const { postId } = req.params;

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const post = await Post.findById(postId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        const existingLike = post.likes.find(
            like => like.userId.toString() === user._id.toString()
        );

        if (existingLike) {
            post.likes = post.likes.filter(
                like => like.userId.toString() !== user._id.toString()
            );
        } else {
            post.likes.push({
                userId: user._id,
                username: user.username
            });
        }

        await post.save();

        res.status(200).json({
            message: existingLike ? "Post unliked" : "Post liked",
            likesCount: post.likes.length,
            likes: post.likes
        });

    } catch (error) {
        console.error("Like error:", error);

        res.status(500).json({
            message: "Could not update like"
        });
    }
};


// ADD COMMENT
const addComment = async (req, res) => {
    try {
        const { postId } = req.params;
        const { text } = req.body;

        if (!text?.trim()) {
            return res.status(400).json({
                message: "Comment cannot be empty"
            });
        }

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const post = await Post.findById(postId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found"
            });
        }

        post.comments.push({
            userId: user._id,
            username: user.username,
            text: text.trim()
        });

        await post.save();

        res.status(201).json({
            message: "Comment added successfully",
            commentsCount: post.comments.length,
            comments: post.comments
        });

    } catch (error) {
        console.error("Comment error:", error);

        res.status(500).json({
            message: "Could not add comment"
        });
    }
};


module.exports = {
    createPost,
    getPosts,
    toggleLike,
    addComment
};