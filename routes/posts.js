import express from 'express';
import { Post } from '../models.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// @desc    Get all posts (with basic sorting by newest and pagination)
// @route   GET /api/posts
// @access  Public
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const totalPosts = await Post.countDocuments();
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'username fullName avatar');

    res.json({
      posts,
      page,
      pages: Math.ceil(totalPosts / limit),
      totalPosts
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    res.status(500).json({ message: 'Server error: ' + error.message });
  }
});

// @desc    Create a new post
// @route   POST /api/posts
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { text, image } = req.body;

    if (!text && !image) {
      return res.status(400).json({ message: 'Post must contain either text or an image' });
    }

    const post = await Post.create({
      user: req.user._id,
      username: req.user.username,
      userAvatar: req.user.avatar || '',
      text: text || '',
      image: image || '',
      likes: [],
      comments: []
    });

    const populatedPost = await Post.findById(post._id).populate('user', 'username fullName avatar');

    res.status(201).json(populatedPost);
  } catch (error) {
    console.error('Error creating post:', error);
    res.status(500).json({ message: 'Server error: ' + error.message });
  }
});

// @desc    Like / Unlike a post
// @route   POST /api/posts/:id/like
// @access  Private
router.post('/:id/like', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Check if the post has already been liked by this user
    const alreadyLikedIndex = post.likes.findIndex(
      (like) => like.user.toString() === req.user._id.toString()
    );

    if (alreadyLikedIndex > -1) {
      // Already liked, so unlike (remove from array)
      post.likes.splice(alreadyLikedIndex, 1);
    } else {
      // Like (add to array)
      post.likes.push({
        user: req.user._id,
        username: req.user.username
      });
    }

    await post.save();
    
    const updatedPost = await Post.findById(post._id).populate('user', 'username fullName avatar');
    res.json(updatedPost);
  } catch (error) {
    console.error('Error toggling like:', error);
    res.status(500).json({ message: 'Server error: ' + error.message });
  }
});

// @desc    Comment on a post
// @route   POST /api/posts/:id/comment
// @access  Private
router.post('/:id/comment', protect, async (req, res) => {
  try {
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const newComment = {
      user: req.user._id,
      username: req.user.username,
      userAvatar: req.user.avatar || '',
      text,
      createdAt: new Date()
    };

    post.comments.push(newComment);
    await post.save();

    const updatedPost = await Post.findById(post._id).populate('user', 'username fullName avatar');
    res.status(201).json(updatedPost);
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ message: 'Server error: ' + error.message });
  }
});

export default router;
