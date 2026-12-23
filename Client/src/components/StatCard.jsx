export default function StatCard({ label, value, colorClass, icon }) {
  return (
    <article className="card stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value ?? 0}</div>
      </div>
      <div className={`stat-icon ${colorClass}`}>{icon}</div>
    </article>
  );
}
