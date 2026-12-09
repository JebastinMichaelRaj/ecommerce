import { StarIcon } from './Icons';

export default function Stars({ value = 0, count, size }) {
  const rounded = Math.round(value);
  return (
    <span className="stars" role="img" aria-label={`Rated ${value.toFixed(1)} out of 5${count !== undefined ? ` from ${count} reviews` : ''}`}>
      {[1, 2, 3, 4, 5].map((n) => (<span key={n} className={n <= rounded ? 'star-on' : 'star-off'}><StarIcon style={size ? { width: size, height: size } : undefined} /></span>))}
      {count !== undefined && <span>({count})</span>}
    </span>
  );
}
