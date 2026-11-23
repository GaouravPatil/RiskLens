import { useMemo } from "react";
import { Activity, Clock } from "lucide-react";

const formatStatus = (status) => {
  if (!status) return "Unknown";
  return status.replace(/_/g, " ");
};

export default function AuditFeed({ risks = [], onSelectRisk }) {
  const activityStream = useMemo(() => {
    const items = [];

    risks.forEach((risk) => {
      if (risk.reviewed_at) {
        items.push({
          id: `${risk.risk_id}-${risk.reviewed_at}`,
          riskId: risk.risk_id,
          riskCode: risk.risk_code,
          riskType: risk.risk_type,
          severity: risk.severity,
          status: risk.status,
          reviewedBy: risk.reviewed_by,
          reviewedByName: risk.reviewed_by_name,
          timestamp: risk.reviewed_at,
          summary: risk.ai_summary,
        });
      }
    });

    return items.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [risks]);

  return (
    <section className="panel audit-panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <Activity size={16} className="title-icon" />
            Recent status changes
          </h2>
          <p className="panel-subtitle">
            Every case that has been reviewed, newest first.
          </p>
        </div>
        <span className="panel-meta">
          {activityStream.length} {activityStream.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {activityStream.length === 0 ? (
        <div className="empty-state">
          <Clock size={26} className="icon-muted" />
          <p>Nothing here yet.</p>
          <span>Status changes made in the case view will show up here.</span>
        </div>
      ) : (
        <div className="audit-list">
          {activityStream.map((item) => (
            <button
              key={item.id}
              type="button"
              className="audit-row"
              onClick={() => onSelectRisk(item.riskId)}
            >
              <div className="audit-main">
                <div className="audit-line">
                  <span className="risk-code">{item.riskCode}</span>
                  <span className={`severity-tag severity-${item.severity}`}>
                    {item.severity}
                  </span>
                  <span className="audit-type">
                    {item.riskType?.replace(/_/g, " ").toLowerCase()}
                  </span>
                </div>
                <div className="audit-meta">
                  <span>
                    Changed to{" "}
                    <span className={`status-badge badge-${item.status}`}>
                      {formatStatus(item.status)}
                    </span>
                  </span>
                  <span className="separator">·</span>
                  <span>
                    {item.reviewedByName ||
                      (item.reviewedBy ? `User #${item.reviewedBy}` : "Unknown reviewer")}
                  </span>
                </div>
                {item.summary && (
                  <p className="audit-summary">
                    {item.summary.replace(/^\[AI Alert\]\s*/i, "")}
                  </p>
                )}
              </div>

              <span className="audit-time">
                {new Date(item.timestamp).toLocaleString([], {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
