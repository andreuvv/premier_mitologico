import { Link } from 'react-router-dom';
import { FaRegClock } from 'react-icons/fa';
import type { BlogPost } from '../../types';
import { readingMinutes, shortBlogDate } from './blogUtils';
import styles from './Blog.module.css';

interface BlogMetaProps {
  post: BlogPost;
  small?: boolean;
}

/** Author, date and reading time of a post. */
export default function BlogMeta({ post, small = false }: BlogMetaProps) {
  return (
    <span className={`${styles.meta} ${small ? styles.metaSmall : ''}`}>
      <span className={styles.avatar} aria-hidden="true">{post.author.charAt(0).toUpperCase()}</span>
      <Link to={`/players/${encodeURIComponent(post.author)}`} className={styles.author}>{post.author}</Link>
      <span aria-hidden="true">·</span>
      <time dateTime={post.date}>{shortBlogDate(post.date)}</time>
      <span aria-hidden="true">·</span>
      <span className={styles.readTime}><FaRegClock aria-hidden="true" />{readingMinutes(post)} min de lectura</span>
    </span>
  );
}
