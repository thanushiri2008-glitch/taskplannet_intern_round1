import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "./api";
import "./App.css";

function App() {
    const [user, setUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("user")) || null;
        } catch {
            return null;
        }
    });

    const [isLogin, setIsLogin] = useState(true);
    const [form, setForm] = useState({
        username: "",
        email: "",
        password: ""
    });

    const [posts, setPosts] = useState([]);
    const [content, setContent] = useState("");
    const [image, setImage] = useState(null);
    const [imagePreview, setImagePreview] = useState("");
    const [comments, setComments] = useState({});
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const [activeFilter, setActiveFilter] = useState("All Posts");
    const [search, setSearch] = useState("");
    const [showProfile, setShowProfile] = useState(false);

    const [theme, setTheme] = useState(
        () => localStorage.getItem("connectly-theme") || "purple"
    );

    const displayName = user?.username || user?.fullName || "User";
    const currentUserId = user?.id || user?._id;

    useEffect(() => {
        document.documentElement.setAttribute("data-theme", theme);
        localStorage.setItem("connectly-theme", theme);
    }, [theme]);

    useEffect(() => {
        if (user) loadPosts();
    }, [user]);

    const loadPosts = async () => {
        try {
            const data = await apiRequest("/posts");
            setPosts(Array.isArray(data) ? data : data.posts || []);
        } catch (error) {
            setMessage(error.message || "Unable to load posts.");
        }
    };

    const handleAuth = async (event) => {
        event.preventDefault();
        setLoading(true);
        setMessage("");

        try {
            const endpoint = isLogin
                ? "/auth/login"
                : "/auth/register";

            const data = await apiRequest(endpoint, {
                method: "POST",
                body: JSON.stringify(form)
            });

            if (isLogin) {
                localStorage.setItem("token", data.token);
                localStorage.setItem("user", JSON.stringify(data.user));

                setUser(data.user);
                setMessage("Welcome to Connectly!");
            } else {
                setMessage("Account created! Please log in.");

                setIsLogin(true);

                setForm({
                    username: "",
                    email: form.email,
                    password: ""
                });
            }

        } catch (error) {
            setMessage(error.message || "Authentication failed.");
        } finally {
            setLoading(false);
        }
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        setUser(null);
        setPosts([]);
        setShowProfile(false);
        setSearch("");
        setMessage("");
    };

    const handleImage = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setMessage("Please select a valid image.");
            event.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setMessage("Image must be smaller than 5 MB.");
            event.target.value = "";
            return;
        }

        if (imagePreview) {
            URL.revokeObjectURL(imagePreview);
        }

        setImage(file);
        setImagePreview(URL.createObjectURL(file));
    };

    const createPost = async (event) => {
        event.preventDefault();

        if (!content.trim() && !image) {
            setMessage("Write something or select an image.");
            return;
        }

        const formData = new FormData();

        formData.append("content", content.trim());

        if (image) {
            formData.append("image", image);
        }

        try {
            setLoading(true);

            await apiRequest("/posts", {
                method: "POST",
                body: formData
            });

            setContent("");
            setImage(null);

            if (imagePreview) {
                URL.revokeObjectURL(imagePreview);
            }

            setImagePreview("");

            setMessage("Your post was published!");

            await loadPosts();

            setActiveFilter("All Posts");
            setShowProfile(false);

        } catch (error) {
            setMessage(error.message || "Could not publish the post.");
        } finally {
            setLoading(false);
        }
    };

    const toggleLike = async (postId) => {
        try {
            await apiRequest(`/posts/${postId}/like`, {
                method: "PUT"
            });

            await loadPosts();

        } catch (error) {
            setMessage(error.message || "Could not update like.");
        }
    };

    const addComment = async (postId) => {
        const text = comments[postId]?.trim();

        if (!text) return;

        try {
            await apiRequest(`/posts/${postId}/comments`, {
                method: "POST",
                body: JSON.stringify({ text })
            });

            setComments(previous => ({
                ...previous,
                [postId]: ""
            }));

            await loadPosts();

        } catch (error) {
            setMessage(error.message || "Could not add comment.");
        }
    };

    const isLiked = (post) => {
        return post.likes?.some((like) => {
            const likeId = like.userId?._id || like.userId;

            return String(likeId) === String(currentUserId);
        }) || false;
    };

    const myPosts = useMemo(() => {
        return posts.filter((post) =>
            String(post.userId?._id || post.userId) ===
            String(currentUserId)
        );
    }, [posts, currentUserId]);

    const filteredPosts = useMemo(() => {
        const query = search.trim().toLowerCase();

        let result = posts.filter((post) => {
            const username = String(post.username || "").toLowerCase();
            const body = String(post.content || "").toLowerCase();

            const matchesSearch =
                !query ||
                username.includes(query) ||
                body.includes(query);

            const matchesMine =
                activeFilter !== "My Posts" ||
                String(post.userId?._id || post.userId) ===
                String(currentUserId);

            return matchesSearch && matchesMine;
        });

        if (activeFilter === "Most Liked") {
            result = [...result].sort(
                (a, b) =>
                    (b.likes?.length || 0) -
                    (a.likes?.length || 0)
            );
        }

        if (activeFilter === "Most Commented") {
            result = [...result].sort(
                (a, b) =>
                    (b.comments?.length || 0) -
                    (a.comments?.length || 0)
            );
        }

        return result;

    }, [posts, search, activeFilter, currentUserId]);

    const totalLikesReceived = myPosts.reduce(
        (total, post) => total + (post.likes?.length || 0),
        0
    );

    const getImageUrl = (url) => {
        if (!url) return "";

        if (url.startsWith("http")) {
            return url;
        }

        return `http://localhost:5000${url}`;
    };

    const avatarLetter = (name) => {
        return String(name || "U").charAt(0).toUpperCase();
    };

    const PostCard = ({ post }) => (
        <article className="post-card">

            <div className="post-header">

                <div className="avatar">
                    {avatarLetter(post.username)}
                </div>

                <div className="post-author">
                    <h3>{post.username || "Connectly User"}</h3>

                    <p>
                        {post.createdAt
                            ? new Date(post.createdAt).toLocaleString()
                            : "Recently"}
                    </p>
                </div>

                <span className="post-badge">COMMUNITY</span>

            </div>

            {post.content && (
                <p className="post-content">
                    {post.content}
                </p>
            )}

            {post.imageUrl && (
                <img
                    className="post-image"
                    src={getImageUrl(post.imageUrl)}
                    alt="Community post"
                />
            )}

            <div className="post-stats">
                <span>💜 {post.likes?.length || 0} Likes</span>

                <span>💬 {post.comments?.length || 0} Comments</span>
            </div>

            <div className="post-actions">

                <button
                    className={isLiked(post) ? "liked" : ""}
                    onClick={() => toggleLike(post._id)}
                >
                    {isLiked(post) ? "♥ Liked" : "♡ Like"}
                </button>

                <button
                    onClick={() =>
                        document
                            .getElementById(`comment-${post._id}`)
                            ?.focus()
                    }
                >
                    💬 Comment
                </button>

            </div>

            <div className="comment-section">

                {post.comments?.map((comment, index) => (
                    <div
                        className="comment"
                        key={comment._id || index}
                    >
                        <strong>
                            {comment.username || "User"}
                        </strong>

                        <span>{comment.text}</span>
                    </div>
                ))}

                <div className="comment-input">

                    <input
                        id={`comment-${post._id}`}
                        type="text"
                        placeholder="Write a comment..."
                        value={comments[post._id] || ""}
                        onChange={(event) =>
                            setComments(previous => ({
                                ...previous,
                                [post._id]: event.target.value
                            }))
                        }
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                addComment(post._id);
                            }
                        }}
                    />

                    <button
                        type="button"
                        onClick={() => addComment(post._id)}
                    >
                        Send
                    </button>

                </div>

            </div>

        </article>
    );

    // LOGIN AND SIGNUP

    if (!user) {
        return (
            <div className="app auth-page">

                <nav className="navbar auth-navbar">
                    <h1>✦ 3W Business Private Limited</h1>

                    <span className="auth-tagline">
                        Where Connections Become Communities
                    </span>
                </nav>

                <main className="auth-container">

                    <div className="auth-card">

                        <div className="auth-icon">✦</div>

                        <h2>
                            {isLogin
                                ? "Welcome Back!"
                                : "Join Connectly"}
                        </h2>

                        <p>
                            {isLogin
                                ? "Connect, share and discover something new."
                                : "Create an account and become part of our community."}
                        </p>

                        {message && (
                            <div className="message">
                                {message}
                            </div>
                        )}

                        <form onSubmit={handleAuth}>

                            {!isLogin && (
                                <input
                                    type="text"
                                    placeholder="Your username"
                                    value={form.username}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            username: event.target.value
                                        })
                                    }
                                    required
                                />
                            )}

                            <input
                                type="email"
                                placeholder="Email address"
                                value={form.email}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        email: event.target.value
                                    })
                                }
                                required
                            />

                            <input
                                type="password"
                                placeholder="Password (minimum 8 characters)"
                                value={form.password}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        password: event.target.value
                                    })
                                }
                                minLength={8}
                                required
                            />

                            <button
                                className="primary-btn auth-submit"
                                type="submit"
                                disabled={loading}
                            >
                                {loading
                                    ? "Please wait..."
                                    : isLogin
                                        ? "Login to Connectly →"
                                        : "Create Account →"}
                            </button>

                        </form>

                        <div className="auth-switch">

                            {isLogin
                                ? "New to Connectly?"
                                : "Already have an account?"}

                            <button
                                type="button"
                                onClick={() => {
                                    setIsLogin(!isLogin);
                                    setMessage("");
                                }}
                            >
                                {isLogin ? " Sign Up" : " Login"}
                            </button>

                        </div>

                    </div>

                </main>

                <footer className="footer">
                    © 2026 Connectly. Made for meaningful connections.
                </footer>

            </div>
        );
    }

    // MAIN APPLICATION

    return (
        <div className="app">

            {/* NAVIGATION */}

            <nav className="navbar">

                <button
                    className="brand-button"
                    onClick={() => setShowProfile(false)}
                >
                    ✦ Connectly
                </button>

                {!showProfile && (
                    <div className="nav-search">

                        <span>⌕</span>

                        <input
                            type="search"
                            placeholder="Search usernames or posts..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />

                        {search && (
                            <button
                                className="clear-search"
                                onClick={() => setSearch("")}
                            >
                                ×
                            </button>
                        )}

                    </div>
                )}

                <div className="nav-user">

                    <label className="theme-control">

                        <span>🎨</span>

                        <select
                            value={theme}
                            onChange={(event) =>
                                setTheme(event.target.value)
                            }
                        >
                            <option value="purple">Purple & White</option>
                            <option value="dark">Dark Mode</option>
                            <option value="pink">Pink & White</option>
                            <option value="brown">Brown & Cream</option>
                            <option value="blue">Blue & White</option>
                        </select>

                    </label>

                    <button
                        className="profile-nav-button"
                        onClick={() => setShowProfile(true)}
                    >
                        <span className="mini-avatar">
                            {avatarLetter(displayName)}
                        </span>

                        <span className="profile-nav-name">
                            {displayName}
                        </span>
                    </button>

                    <button
                        className="logout-btn"
                        onClick={logout}
                    >
                        Logout
                    </button>

                </div>

            </nav>

            <main className="page-container">

                {message && (
                    <div className="message app-message">
                        <span>{message}</span>

                        <button onClick={() => setMessage("")}>
                            ×
                        </button>
                    </div>
                )}

                {/* PROFILE PAGE */}

                {showProfile ? (

                    <section className="profile-page">

                        <button
                            className="back-button"
                            onClick={() => setShowProfile(false)}
                        >
                            ← Back to Feed
                        </button>

                        <div className="profile-hero">

                            <div className="profile-cover"></div>

                            <div className="profile-main-info">

                                <div className="profile-avatar-large">
                                    {avatarLetter(displayName)}
                                </div>

                                <div className="profile-identity">

                                    <span className="eyebrow">
                                        YOUR CONNECTLY PROFILE
                                    </span>

                                    <h1>{displayName}</h1>

                                    <p>{user.email || "Email not available"}</p>

                                </div>

                            </div>

                            <div className="profile-stats">

                                <div>
                                    <strong>{myPosts.length}</strong>
                                    <span>Posts</span>
                                </div>

                                <div>
                                    <strong>{totalLikesReceived}</strong>
                                    <span>Likes received</span>
                                </div>

                                <div>
                                    <strong>{posts.length}</strong>
                                    <span>Community posts</span>
                                </div>

                            </div>

                        </div>

                        <div className="profile-post-heading">

                            <div>
                                <h2>Your Posts</h2>

                                <p>
                                    Everything you've shared with the community.
                                </p>
                            </div>

                            <button
                                className="primary-btn"
                                onClick={() => setShowProfile(false)}
                            >
                                Explore Feed
                            </button>

                        </div>

                        {myPosts.length === 0 ? (

                            <div className="empty-feed">

                                <div className="empty-icon">✦</div>

                                <h3>You haven't posted yet</h3>

                                <p>
                                    Your posts will appear here after you publish them.
                                </p>

                                <button
                                    className="primary-btn"
                                    onClick={() => setShowProfile(false)}
                                >
                                    Create your first post
                                </button>

                            </div>

                        ) : (

                            <div className="posts-list">

                                {[...myPosts]
                                    .sort((a, b) =>
                                        new Date(b.createdAt || 0) -
                                        new Date(a.createdAt || 0)
                                    )
                                    .map(post => (
                                        <PostCard
                                            key={post._id}
                                            post={post}
                                        />
                                    ))}

                            </div>

                        )}

                    </section>

                ) : (

                    <>

                        {/* WELCOME */}

                        <section className="welcome-banner">

                            <div>
                                <span className="eyebrow">
                                    YOUR COMMUNITY, YOUR SPACE
                                </span>

                                <h2>Discover & Connect ✨</h2>

                                <p>
                                    Every connection begins with a conversation.
                                </p>
                            </div>

                            <div className="banner-decoration">✦</div>

                        </section>

                        {/* CREATE POST */}

                        <section className="create-section">

                            <div className="section-heading">

                                <div>
                                    <span className="eyebrow">
                                        SHARE WITH EVERYONE
                                    </span>

                                    <h2>Create a Post</h2>

                                    <p>
                                        What's happening in your world?
                                    </p>
                                </div>

                            </div>

                            <div className="create-card">

                                <div className="create-heading">

                                    <div className="avatar">
                                        {avatarLetter(displayName)}
                                    </div>

                                    <div>
                                        <h3>{displayName}</h3>

                                        <p>
                                            Share something with your community.
                                        </p>
                                    </div>

                                </div>

                                <form onSubmit={createPost}>

                                    <textarea
                                        placeholder="Write something you'd like to share..."
                                        value={content}
                                        onChange={(event) =>
                                            setContent(event.target.value)
                                        }
                                        rows="4"
                                    />

                                    {imagePreview && (
                                        <div className="image-preview">

                                            <img
                                                src={imagePreview}
                                                alt="Selected post preview"
                                            />

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    URL.revokeObjectURL(imagePreview);
                                                    setImage(null);
                                                    setImagePreview("");
                                                }}
                                            >
                                                Remove image
                                            </button>

                                        </div>
                                    )}

                                    <div className="create-actions">

                                        <label className="image-upload">
                                            📷 Add Photo

                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handleImage}
                                            />
                                        </label>

                                        <button
                                            className="primary-btn"
                                            type="submit"
                                            disabled={loading}
                                        >
                                            {loading
                                                ? "Publishing..."
                                                : "Publish Post ↗"}
                                        </button>

                                    </div>

                                </form>

                            </div>

                        </section>

                        {/* POSTS FEED */}

                        <section className="feed-section">

                            <div className="feed-toolbar">

                                <div>
                                    <span className="eyebrow">
                                        STAY IN THE LOOP
                                    </span>

                                    <h2>Posts Feed</h2>

                                    <p>
                                        Discover what your community is sharing.
                                    </p>
                                </div>

                                <button
                                    className="refresh-btn"
                                    onClick={loadPosts}
                                >
                                    ↻ Refresh
                                </button>

                            </div>

                            <div className="feed-controls">

                                <div className="feed-tabs">

                                    {[
                                        "All Posts",
                                        "My Posts",
                                        "Most Liked",
                                        "Most Commented"
                                    ].map(filter => (

                                        <button
                                            key={filter}
                                            className={
                                                activeFilter === filter
                                                    ? "selected"
                                                    : ""
                                            }
                                            onClick={() =>
                                                setActiveFilter(filter)
                                            }
                                        >
                                            {filter}
                                        </button>

                                    ))}

                                </div>

                                <span className="result-count">
                                    {filteredPosts.length} posts
                                </span>

                            </div>

                            {filteredPosts.length === 0 ? (

                                <div className="empty-feed">

                                    <div className="empty-icon">⌕</div>

                                    <h3>
                                        {search.trim()
                                            ? "No matching posts found"
                                            : "No posts yet"}
                                    </h3>

                                    <p>
                                        {search.trim()
                                            ? "Try another username or a different word from the post."
                                            : "Be the first to share something with your community!"}
                                    </p>

                                    {search.trim() && (
                                        <button
                                            className="secondary-btn"
                                            onClick={() => setSearch("")}
                                        >
                                            Clear Search
                                        </button>
                                    )}

                                </div>

                            ) : (

                                <div className="posts-list">

                                    {filteredPosts.map(post => (
                                        <PostCard
                                            key={post._id}
                                            post={post}
                                        />
                                    ))}

                                </div>

                            )}

                        </section>

                    </>

                )}

            </main>

            <footer className="app-footer">
                <span>© 2026 Connectly</span>
                <span>Where Connections Become Communities.</span>
            </footer>

        </div>
    );
}

export default App;