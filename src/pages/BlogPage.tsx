import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FaArrowRight, FaRegImage } from 'react-icons/fa';
import { fetchAllBlogPosts } from '../services/blogService';
import type { BlogPost } from '../types';
import BlogMeta from './blog/BlogMeta';
import { blogTags } from './blog/blogUtils';
import styles from './blog/Blog.module.css';

function Cover({ post, className }: { post: BlogPost; className: string }) {
  return post.homeImage ? (
    <img src={post.homeImage} alt="" className={className} loading="lazy" />
  ) : (
    <span className={`${className} ${styles.coverEmpty}`} aria-hidden="true"><FaRegImage /></span>
  );
}

function Tags({ tags }: { tags: string[] }) {
  return (
    <div className={styles.tags}>
      {tags.map((tag) => <span key={tag} className={styles.tag}>{tag}</span>)}
    </div>
  );
}

const BlogPage = () => {
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTag = searchParams.get('tag');

  useEffect(() => {
    let cancelled = false;
    fetchAllBlogPosts().then((all) => {
      if (!cancelled) setPosts(all);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const tags = useMemo(() => blogTags(posts ?? []), [posts]);
  const visible = useMemo(
    () => (posts ?? []).filter((post) => !activeTag || post.tags.includes(activeTag)),
    [posts, activeTag],
  );

  const selectTag = (tag: string | null) => {
    setSearchParams(tag ? { tag } : {}, { replace: true });
  };

  const [featured, ...rest] = visible;

  return (
    <main className={styles.page}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <span className={styles.kicker}>Comunidad Mitóxicos</span>
          <h1 className={styles.title}>Blog</h1>
          <p className={styles.lede}>Crónicas de torneos, anuncios y novedades de la comunidad.</p>
        </div>
        {tags.length > 1 && (
          <div className={styles.tagBar} role="group" aria-label="Filtrar por etiqueta">
            {[null, ...tags.slice(0, 4)].map((tag) => (
              <button
                key={tag ?? 'all'}
                type="button"
                className={styles.tagButton}
                aria-pressed={activeTag === tag}
                onClick={() => selectTag(tag)}
              >
                {tag ?? 'Todos'}
              </button>
            ))}
          </div>
        )}
      </div>

      {posts === null ? (
        <p className={styles.state}>Cargando publicaciones…</p>
      ) : !featured ? (
        <p className={styles.state}>No hay publicaciones {activeTag ? `con la etiqueta «${activeTag}»` : 'todavía'}.</p>
      ) : (
        <>
          <article className={styles.featured}>
            <Link to={`/blog/${featured.slug}`} className={styles.featuredMedia} tabIndex={-1} aria-hidden="true">
              <Cover post={featured} className={styles.featuredCover} />
            </Link>
            <div className={styles.featuredBody}>
              <span className={styles.kicker}>Lo último</span>
              <h2 className={styles.featuredTitle}><Link to={`/blog/${featured.slug}`}>{featured.title}</Link></h2>
              <p className={styles.excerpt}>{featured.excerpt}</p>
              <Tags tags={featured.tags} />
              <BlogMeta post={featured} />
              <Link to={`/blog/${featured.slug}`} className={styles.readMore}>
                Leer publicación <FaArrowRight aria-hidden="true" />
              </Link>
            </div>
          </article>

          {rest.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Más publicaciones</h2>
              <div className={styles.grid}>
                {rest.map((post) => (
                  <article key={post.slug} className={styles.card}>
                    <Link to={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true">
                      <Cover post={post} className={styles.cardCover} />
                    </Link>
                    <div className={styles.cardBody}>
                      <Tags tags={post.tags} />
                      <h3 className={styles.cardTitle}><Link to={`/blog/${post.slug}`}>{post.title}</Link></h3>
                      <p className={styles.cardExcerpt}>{post.excerpt}</p>
                      <BlogMeta post={post} small />
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
};

export default BlogPage;
