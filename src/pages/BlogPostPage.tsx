import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { FaArrowLeft, FaLink } from 'react-icons/fa';
import { fetchAllBlogPosts } from '../services/blogService';
import type { BlogPost } from '../types';
import BlogMeta from './blog/BlogMeta';
import styles from './blog/Blog.module.css';

interface Loaded {
  slug: string;
  post: BlogPost | null;
  older: BlogPost | null;
  newer: BlogPost | null;
}

const BlogPostPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAllBlogPosts().then((posts) => {
      if (cancelled) return;
      // Posts come newest first.
      const index = posts.findIndex((post) => post.slug === slug);
      setLoaded({
        slug: slug ?? '',
        post: index >= 0 ? posts[index] : null,
        newer: index > 0 ? posts[index - 1] : null,
        older: index >= 0 && index < posts.length - 1 ? posts[index + 1] : null,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (!loaded || loaded.slug !== slug) {
    return <main className={styles.page}><p className={styles.state}>Cargando…</p></main>;
  }

  const { post, older, newer } = loaded;
  if (!post) {
    return (
      <main className={styles.page}>
        <div className={styles.state}>
          <h1 className={styles.notFoundTitle}>No encontramos esa publicación</h1>
          <Link to="/blog" className={styles.readMore}><FaArrowLeft aria-hidden="true" /> Volver al blog</Link>
        </div>
      </main>
    );
  }

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };

  return (
    <main className={styles.page}>
      <nav aria-label="Ruta" className={styles.crumbs}>
        <Link to="/blog">Blog</Link>
        <span aria-hidden="true" className={styles.crumbSep}>›</span>
        <span aria-current="page" className={styles.crumbCurrent}>{post.title}</span>
      </nav>
      <Link to="/blog" className={styles.backLink}><FaArrowLeft aria-hidden="true" /> Blog</Link>

      <article className={styles.post}>
        <header className={styles.postHead}>
          <div className={styles.tags}>
            {post.tags.map((tag) => (
              <Link key={tag} to={`/blog?tag=${encodeURIComponent(tag)}`} className={styles.tag}>{tag}</Link>
            ))}
          </div>
          <h1 className={styles.postTitle}>{post.title}</h1>
          <p className={styles.postLede}>{post.excerpt}</p>
          <BlogMeta post={post} />
        </header>

        {post.homeImage && <img src={post.homeImage} alt="" className={styles.postCover} />}

        <div className={styles.content}>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
        </div>

        <footer className={styles.postFooter}>
          <span className={styles.authorCard}>
            <span className={`${styles.avatar} ${styles.avatarLarge}`} aria-hidden="true">{post.author.charAt(0).toUpperCase()}</span>
            <span className={styles.authorText}>
              <b>{post.author}</b>
              <Link to={`/players/${encodeURIComponent(post.author)}`}>Ver su página de jugador</Link>
            </span>
          </span>
          <button type="button" className={styles.button} onClick={copyLink}>
            <FaLink aria-hidden="true" /> {copied ? 'Enlace copiado' : 'Copiar enlace'}
          </button>
        </footer>

        {(older || newer) && (
          <nav aria-label="Más del blog" className={styles.postNav}>
            {older && (
              <Link to={`/blog/${older.slug}`} className={styles.postNavCard}>
                <span className={styles.postNavLabel}>← Anterior</span>
                <b>{older.title}</b>
              </Link>
            )}
            {newer && (
              <Link to={`/blog/${newer.slug}`} className={`${styles.postNavCard} ${styles.postNavNext}`}>
                <span className={styles.postNavLabel}>Siguiente →</span>
                <b>{newer.title}</b>
              </Link>
            )}
          </nav>
        )}
      </article>
    </main>
  );
};

export default BlogPostPage;
