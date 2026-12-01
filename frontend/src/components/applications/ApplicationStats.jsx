
import {
  Award,
  CalendarCheck2,
  ClipboardList,
  Clock3,
  ListChecks,
  XCircle
} from "lucide-react";

const cards = [
  {
    label: "Total",
    key: "total",
    icon: ClipboardList
  },
  {
    label: "Applied",
    key: "Applied",
    icon: Clock3
  },
  {
    label: "Shortlisted",
    key: "Shortlisted",
    icon: ListChecks
  },
  {
    label: "Interview",
    key: "Interview",
    icon: CalendarCheck2
  },
  {
    label: "Offered",
    key: "Offered",
    icon: Award
  },
  {
    label: "Rejected",
    key: "Rejected",
    icon: XCircle
  }
];

export default function ApplicationStats({
  stats
}) {
  return (
    <div
      className="application-stats-grid"
      aria-label="Your recorded application statuses"
    >
      {cards.map(
        ({ label, key, icon: Icon }) => (
          <div
            className="application-stat-card"
            key={key}
          >
            <div className="application-stat-icon blue">
              <Icon size={19} />
            </div>

            <div>
              <span>
                {label}
              </span>

              <strong>
                {stats?.[key] ?? "—"}
              </strong>
            </div>
          </div>
        )
      )}
    </div>
  );
}
