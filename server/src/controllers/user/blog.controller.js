const mongoose = require('mongoose');
const Blog = require('../../models/blog.model');
const BlogCategory = require('../../models/blog-category.model');
const { publicArticleDetail } = require('../../utils/publicArticleDetail');

const positiveInt = (value, fallback) => /^\d+$/.test(String(value ?? '')) && Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : fallback;
const escapeRegex = (value) => [...value].map((ch) => '\\^$.*+?()[]{}|'.includes(ch) ? '\\' + ch : ch).join('');

// @desc    Get all published blog articles (public)
// @route   GET /api/blogs
// @access  Public
exports.getPublishedBlogs = async (req, res, next) => {
  try {
    const page = Math.min(positiveInt(req.query.page, 1), 1000000);
    const limit = Math.min(positiveInt(req.query.limit, 12), 100);
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 200) : '';
    const query = { isPublished: true };

    if (category && category.toLowerCase() !== 'all') {
      const categoryDoc = await BlogCategory.findOne({ slug: category });
      if (categoryDoc) query.category = categoryDoc._id;
      else if (mongoose.isObjectIdOrHexString(category)) query.category = category;
      else return res.status(200).json({
        status: 'success', results: 0, totalCount: 0, totalPages: 0, currentPage: page, data: { blogs: [] },
      });
    }

    if (search) {
      const literal = escapeRegex(search);
      query.$or = ['title', 'excerpt', 'tags'].map((field) => ({ [field]: { $regex: literal, $options: 'i' } }));
    }

    const skip = (page - 1) * limit;
    const [blogs, totalCount] = await Promise.all([
      Blog.find(query)
        .populate('category', 'name slug')
        .sort({ publishedAt: -1, createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .select('-content -seo')
        .lean(),
      Blog.countDocuments(query),
    ]);

    res.status(200).json({
      status: 'success',
      results: blogs.length,
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
      currentPage: page,
      data: { blogs },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get active blog categories (public)
// @route   GET /api/blogs/categories
// @access  Public
exports.getActiveCategories = async (req, res, next) => {
  try {
    const categories = await BlogCategory.find({ isActive: true })
      .sort({ createdAt: -1 })
      .select('name slug')
      .lean();

    res.status(200).json({
      status: 'success',
      results: categories.length,
      data: { categories },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single published blog by slug
// @route   GET /api/blogs/:slug?format=text (optional; by default preserves HTML)
// @access  Public
exports.getBlogBySlug = async (req, res, next) => {
  try {
    const blog = await Blog.findOneAndUpdate(
      { slug: req.params.slug, isPublished: true },
      { $inc: { views: 1 } },
      { new: true }
    ).populate('category', 'name slug');

    if (!blog) {
      return res.status(404).json({
        status: 'fail',
        message: 'Blog article not found or not yet published.',
      });
    }

    // Get related blogs (same category first, exclude current, max 8)
    const blogCatId = blog.category?._id || blog.category;
    let relatedBlogs = await Blog.find({
      category: blogCatId,
      _id: { $ne: blog._id },
      isPublished: true,
    })
      .populate('category', 'name slug')
      .sort({ publishedAt: -1 })
      .limit(8)
      .select('-content -seo')
      .lean();

    // If fewer than 8, fill with latest published articles from other categories
    if (relatedBlogs.length < 8) {
      const needed = 8 - relatedBlogs.length;
      const excludeIds = [blog._id, ...relatedBlogs.map(b => b._id)];
      const fallbackBlogs = await Blog.find({
        _id: { $nin: excludeIds },
        isPublished: true,
      })
        .populate('category', 'name slug')
        .sort({ publishedAt: -1 })
        .limit(needed)
        .select('-content -seo')
        .lean();

      relatedBlogs = [...relatedBlogs, ...fallbackBlogs];
    }

    res.status(200).json({
      status: 'success',
      data: {
        blog: publicArticleDetail(blog, req.query.format),
        relatedBlogs,
      },
    });
  } catch (error) {
    next(error);
  }
};
