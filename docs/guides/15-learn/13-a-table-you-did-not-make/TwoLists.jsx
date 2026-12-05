import List from './Lists.jsx';
import { today, yesterday } from './data.js';
import styles from './chapter.module.css';

export default function TwoLists() {
  return <div className={`${styles.card} ${styles.two}`}><List title="Yesterday" rows={yesterday} /><List title="Today" rows={today} /></div>;
}
