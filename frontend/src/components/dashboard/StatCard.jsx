export default function StatCard({
  title,
  value,
  change,
  icon: Icon,
  color,
  description
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>

        <div
          className="stat-icon"
          style={{ color, background: `${color}18` }}
        >
          <Icon size={21} />
        </div>
      </div>

      <h2>{value}</h2>

      <div className="stat-bottom">
        <span className="stat-change">{change}</span>
        <span>{description}</span>
      </div>
    </div>
  );
}