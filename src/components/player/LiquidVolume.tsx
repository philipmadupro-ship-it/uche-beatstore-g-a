import styles from './LiquidVolume.module.css';

export function LiquidVolume({ value, muted, change }: {
  value: number; muted: boolean; change: (value: number) => void;
}) {
  return <div className={styles.volume}>
    <div className={styles.rail}>
      <div className={styles.fill} style={{ width: `${value * 100}%` }} />
    </div>
    <input type="range" min="0" max="1" step="0.01" value={value}
      onChange={event => change(event.target.valueAsNumber)}
      aria-label="Volume" aria-valuetext={muted ? 'Muted' : `${Math.round(value * 100)} percent`} />
  </div>;
}
