import { useState, useEffect } from "react";
import { Activity, ShieldAlert, ArrowUpRight } from "lucide-react";
import { getSimulationFeed } from "../services/api";

export default function LiveActivityFeed() {
  const [feed, setFeed] = useState([]);
  const [active, setActive] = useState(false);
  const [filterAnomalies, setFilterAnomalies] = useState(false);

  const fetchFeed = async () => {
    try {
      const res = await getSimulationFeed();
      setFeed(res.feed || []);
      setActive(res.active);
    } catch (err) {
      console.error("Failed to fetch simulation feed", err);
    }
  };

  useEffect(() => {
    fetchFeed();
    const interval = setInterval(fetchFeed, 2000);
    return () => clearInterval(interval);
  }, []);

  const displayedFeed = filterAnomalies
    ? feed.filter((item) => item.type === "risk_event")
    : feed;

  return (
    <section className="panel feed-panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <Activity size={16} className="title-icon" />
            Incoming events
          </h2>
          <p className="panel-subtitle">
            {active
              ? "New rows appear here every couple of seconds."
              : "Recent simulated transactions and risk events."}
          </p>
        </div>

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={filterAnomalies}
            onChange={(e) => setFilterAnomalies(e.target.checked)}
          />
          <span>Anomalies only</span>
        </label>
      </div>

      {displayedFeed.length === 0 ? (
        <div className="empty-state">
          <Activity size={26} className="icon-muted" />
          <p>No events yet.</p>
          <span>
            Use “Start stream” or “Insert sample data” to populate this list.
          </span>
        </div>
      ) : (
        <ul className="feed-list">
          {displayedFeed.map((item, idx) => {
            const isRisk = item.type === "risk_event";
            const timeStr = new Date(item.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            });

            return (
              <li
                key={`${item.code}-${idx}`}
                className={`feed-item ${isRisk ? "is-risk" : ""}`}
              >
                <span className="feed-icon">
                  {isRisk ? (
                    <ShieldAlert size={15} />
                  ) : (
                    <ArrowUpRight size={15} />
                  )}
                </span>

                <div className="feed-body">
                  <div className="feed-line">
                    <span className="feed-code">
                      {item.risk_code || item.code}
                    </span>
                    {isRisk && (
                      <span
                        className={`severity-tag severity-${item.severity}`}
                      >
                        {item.severity} · {item.score}
                      </span>
                    )}
                  </div>
                  <div className="feed-meta">
                    {item.merchant} · {item.location}
                    {isRisk && item.risk_type && (
                      <> · {item.risk_type.replace(/_/g, " ").toLowerCase()}</>
                    )}
                  </div>
                </div>

                <div className="feed-end">
                  <span className="feed-amount">
                    ₹{item.amount?.toLocaleString()}
                  </span>
                  <span className="feed-time">{timeStr}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
