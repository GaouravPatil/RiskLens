import { useCallback, useEffect, useState, useMemo } from "react";
import Login from "./components/Login";
import {
  SeverityDonutChart,
  RiskScoreHistogram,
  EntityBreakdownChart,
  RiskTimelineChart,
} from "./components/AnalystCharts";
import AuditFeed from "./components/AuditFeed";
import StreamControl from "./components/StreamControl";
import LiveActivityFeed from "./components/LiveActivityFeed";
import {
  getCurrentUser,
  getRisk,
  getRiskSummary,
  getRisks,
  getToken,
  logout,
  setUnauthorizedHandler,
  updateRiskStatus,
} from "./services/api";
import { canUpdateStatus } from "./services/permissions";
import {
  ShieldAlert,
  Activity,
  Search,
  RefreshCw,
  X,
  PieChart,
  ChevronRight,
  AlertTriangle,
  Zap,
} from "lucide-react";
import "./App.css";

const STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "investigating", label: "Investigating" },
  { value: "resolved", label: "Resolved" },
  { value: "false_positive", label: "False positive" },
];

const PAGE_META = {
  queue: {
    title: "Cases",
    subtitle: "Review risk events and update their investigation status.",
  },
  stream: {
    title: "Live activity",
    subtitle: "Generate sample data and watch new events arrive.",
  },
  analytics: {
    title: "Analytics",
    subtitle: "A quick read on severity, score ranges, and detection volume.",
  },
  audit: {
    title: "Audit trail",
    subtitle: "Status changes made by analysts, newest first.",
  },
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [sessionNotice, setSessionNotice] = useState("");

  const [risks, setRisks] = useState([]);
  const [summary, setSummary] = useState(null);
  const [selectedRisk, setSelectedRisk] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [activeTab, setActiveTab] = useState("queue");
  const [autoPolling, setAutoPolling] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [minScoreFilter, setMinScoreFilter] = useState(0);

  const canUpdate = canUpdateStatus(user);
  const userRole = user?.role ?? user?.roles?.[0] ?? "USER";
  const page = PAGE_META[activeTab];

  const loadRisks = useCallback(async (isBackground = false) => {
    try {
      if (!isBackground) setLoading(true);
      setError("");

      const [riskData, summaryData] = await Promise.all([
        getRisks(),
        getRiskSummary(),
      ]);

      setRisks(riskData);
      setSummary(summaryData);
    } catch (err) {
      console.error(err);
      if (err.response?.status !== 401) {
        setError("Could not load risk data. Check the API connection.");
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setSelectedRisk(null);
      setSessionNotice("Your session expired. Please sign in again.");
    });
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      if (!getToken()) {
        setAuthChecked(true);
        return;
      }
      try {
        setUser(await getCurrentUser());
      } catch (err) {
        console.error(err);
        logout();
      } finally {
        setAuthChecked(true);
      }
    };
    restoreSession();
  }, []);

  useEffect(() => {
    if (user) {
      loadRisks(false);
    }
  }, [user, loadRisks]);

  useEffect(() => {
    if (!user || !autoPolling) return;

    const interval = setInterval(() => {
      loadRisks(true);
    }, 5000);

    return () => clearInterval(interval);
  }, [user, autoPolling, loadRisks]);

  const handleLogin = (loggedInUser) => {
    setSessionNotice("");
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    setRisks([]);
    setSummary(null);
    setSelectedRisk(null);
    setError("");
  };

  const handleRiskClick = async (riskId) => {
    try {
      setError("");
      setSelectedRisk(await getRisk(riskId));

      if (window.matchMedia("(max-width: 900px)").matches) {
        requestAnimationFrame(() => {
          document
            .querySelector(".detail-panel")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    } catch (err) {
      console.error(err);
      if (err.response?.status !== 401) {
        setError("Could not load that case.");
      }
    }
  };

  const handleStatusUpdate = async (status) => {
    if (!selectedRisk) return;
    const riskId = selectedRisk.risk_id;

    try {
      setUpdatingStatus(true);
      setError("");
      await updateRiskStatus(riskId, status);
      setSelectedRisk(await getRisk(riskId));
      await loadRisks(true);
    } catch (err) {
      console.error(err);
      const resStatus = err.response?.status;
      if (resStatus === 403) {
        setError("Your role does not allow status changes.");
      } else if (resStatus === 400) {
        setError(err.response?.data?.detail ?? "That status change was rejected.");
      } else if (resStatus !== 401) {
        setError("Could not update the case status.");
      }
    } finally {
      setUpdatingStatus(false);
    }
  };

  const filteredRisks = useMemo(() => {
    return risks.filter((r) => {
      if (severityFilter !== "all" && r.severity !== severityFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (r.risk_score < minScoreFilter) return false;

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const code = (r.risk_code || "").toLowerCase();
        const type = (r.risk_type || "").toLowerCase();
        const entity = (r.entity_id || "").toLowerCase();
        const summaryText = (r.ai_summary || "").toLowerCase();
        return (
          code.includes(query) ||
          type.includes(query) ||
          entity.includes(query) ||
          summaryText.includes(query)
        );
      }

      return true;
    });
  }, [risks, severityFilter, statusFilter, minScoreFilter, searchTerm]);

  if (!authChecked) {
    return (
      <div className="loading-screen">
        <RefreshCw className="spin" size={18} />
        <span>Loading RiskLens…</span>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={handleLogin} noticeMessage={sessionNotice} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-section">
          <div className="brand-logo">
            <ShieldAlert size={18} />
          </div>
          <div>
            <div className="brand-title">RiskLens</div>
            <div className="brand-subtitle">Risk operations</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <button
            type="button"
            className={`nav-item ${activeTab === "queue" ? "active" : ""}`}
            aria-current={activeTab === "queue" ? "page" : undefined}
            onClick={() => setActiveTab("queue")}
          >
            <ShieldAlert size={16} />
            <span>Cases</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === "stream" ? "active" : ""}`}
            aria-current={activeTab === "stream" ? "page" : undefined}
            onClick={() => setActiveTab("stream")}
          >
            <Zap size={16} />
            <span>Live activity</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === "analytics" ? "active" : ""}`}
            aria-current={activeTab === "analytics" ? "page" : undefined}
            onClick={() => setActiveTab("analytics")}
          >
            <PieChart size={16} />
            <span>Analytics</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === "audit" ? "active" : ""}`}
            aria-current={activeTab === "audit" ? "page" : undefined}
            onClick={() => setActiveTab("audit")}
          >
            <Activity size={16} />
            <span>Audit trail</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="user-avatar">{user.full_name?.charAt(0) || "U"}</div>
            <div className="user-info">
              <span className="user-name">{user.full_name}</span>
              <span className="user-role">{userRole}</span>
            </div>
          </div>
          <button type="button" className="btn-logout" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div>
            <h1 className="page-title">{page.title}</h1>
            <p className="page-subtitle">{page.subtitle}</p>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className={`auto-refresh-toggle ${autoPolling ? "on" : ""}`}
              onClick={() => setAutoPolling(!autoPolling)}
              aria-pressed={autoPolling}
            >
              <span className="dot" />
              {autoPolling ? "Auto refresh on" : "Auto refresh off"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => loadRisks(false)}
              disabled={loading}
            >
              <RefreshCw size={14} className={loading ? "spin" : ""} />
              Refresh
            </button>
          </div>
        </header>

        <main className="dashboard-main">
          {error && (
            <div className="alert alert-error">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="metrics-grid">
            <div className="card metric-card">
              <span className="metric-label">Total cases</span>
              <div className="metric-value">
                {summary?.total_risks ?? risks.length}
              </div>
              <span className="metric-sub">All recorded risk events</span>
            </div>

            <div className="card metric-card">
              <span className="metric-label">Critical</span>
              <div className="metric-value">
                {summary?.critical_risks ??
                  risks.filter((r) => r.severity === "critical").length}
              </div>
              <span className="metric-sub">Needs immediate review</span>
            </div>

            <div className="card metric-card">
              <span className="metric-label">Open cases</span>
              <div className="metric-value">
                {summary?.open_risks ??
                  risks.filter((r) => r.status === "open").length}
              </div>
              <span className="metric-sub">Waiting on an analyst</span>
            </div>

            <div className="card metric-card">
              <span className="metric-label">Average score</span>
              <div className="metric-value">
                {summary?.average_risk_score ?? "0.0"}
              </div>
              <span className="metric-sub">Across all cases</span>
            </div>
          </div>

          {activeTab === "queue" && (
            <>
              <div className="toolbar-panel">
                <div className="search-box">
                  <Search size={16} className="search-icon" />
                  <input
                    type="search"
                    className="search-input"
                    placeholder="Search cases by code, type, entity, or summary"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                <div className="filter-group">
                  <select
                    className="filter-select"
                    value={severityFilter}
                    onChange={(e) => setSeverityFilter(e.target.value)}
                    aria-label="Filter by severity"
                  >
                    <option value="all">All severities</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>

                  <select
                    className="filter-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by status"
                  >
                    <option value="all">All statuses</option>
                    <option value="open">Open</option>
                    <option value="investigating">Investigating</option>
                    <option value="resolved">Resolved</option>
                    <option value="false_positive">False positive</option>
                  </select>

                  <select
                    className="filter-select"
                    value={minScoreFilter}
                    onChange={(e) => setMinScoreFilter(Number(e.target.value))}
                    aria-label="Minimum risk score"
                  >
                    <option value={0}>Any score</option>
                    <option value={50}>Score 50+</option>
                    <option value={75}>Score 75+</option>
                    <option value={90}>Score 90+</option>
                  </select>
                </div>
              </div>

              <div
                className={`workspace-grid ${selectedRisk ? "has-detail" : ""}`}
              >
                <section className="panel case-list-panel">
                  <div className="panel-header">
                    <div>
                      <h2 className="panel-title">Case queue</h2>
                      <p className="panel-subtitle">
                        Sorted by risk score, highest first
                      </p>
                    </div>
                    <span className="panel-meta">
                      {filteredRisks.length} of {risks.length}
                    </span>
                  </div>

                  <div className="risk-table-container">
                    {filteredRisks.length === 0 ? (
                      <div className="empty-state">
                        <ShieldAlert size={28} className="icon-muted" />
                        <p>No cases match these filters.</p>
                        <span>Try clearing the search or status filter.</span>
                      </div>
                    ) : (
                      filteredRisks.map((risk) => {
                        const isSelected = selectedRisk?.risk_id === risk.risk_id;

                        return (
                          <div
                            key={risk.risk_id}
                            className={`risk-item-card ${isSelected ? "selected" : ""}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleRiskClick(risk.risk_id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleRiskClick(risk.risk_id);
                              }
                            }}
                          >
                            <div className="risk-main-info">
                              <div
                                className={`score-badge severity-${risk.severity}`}
                                title={`${risk.severity} severity`}
                              >
                                {Math.round(risk.risk_score)}
                              </div>
                              <div className="risk-details-col">
                                <div className="risk-code-title">
                                  <span className="risk-code">
                                    {risk.risk_code}
                                  </span>
                                  <span className="risk-type-tag">
                                    {risk.risk_type?.replace(/_/g, " ").toLowerCase()}
                                  </span>
                                </div>
                                <div className="risk-entity-row">
                                  <span>
                                    {risk.entity_type} #{risk.entity_id}
                                  </span>
                                  <span className="separator">·</span>
                                  <span>
                                    Detected{" "}
                                    {new Date(risk.detected_at).toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="risk-row-end">
                              <span
                                className={`status-badge badge-${risk.status}`}
                              >
                                {risk.status?.replace("_", " ")}
                              </span>
                              <ChevronRight size={16} className="icon-muted" />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>

                {selectedRisk && (
                  <aside className="panel detail-panel">
                    <div className="detail-header">
                      <div>
                        <div className="detail-title-row">
                          <span className="risk-code">
                            {selectedRisk.risk_code}
                          </span>
                          <span
                            className={`severity-tag severity-${selectedRisk.severity}`}
                          >
                            {selectedRisk.severity}
                          </span>
                        </div>
                        <span className="risk-type-tag">
                          {selectedRisk.risk_type?.replace(/_/g, " ").toLowerCase()}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="btn-close-detail"
                        onClick={() => setSelectedRisk(null)}
                        aria-label="Close case details"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="detail-section">
                      <span className="detail-label">Status</span>
                      {!canUpdate ? (
                        <p className="read-only-note">
                          Your role ({userRole}) can view cases but not change
                          them.
                        </p>
                      ) : (
                        <div className="status-btn-group">
                          {STATUS_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={updatingStatus}
                              className={`status-option-btn ${
                                selectedRisk.status === opt.value ? "active" : ""
                              }`}
                              onClick={() => handleStatusUpdate(opt.value)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {selectedRisk.ai_summary && (
                      <div className="detail-section">
                        <span className="detail-label">Summary</span>
                        <p className="detail-text">
                          {selectedRisk.ai_summary.replace(
                            /^\[AI Alert\]\s*/i,
                            ""
                          )}
                        </p>
                      </div>
                    )}

                    <div className="detail-section">
                      <span className="detail-label">
                        Evidence ({selectedRisk.evidence?.length || 0})
                      </span>
                      {selectedRisk.evidence?.length ? (
                        selectedRisk.evidence.map((ev) => (
                          <div key={ev.evidence_id} className="evidence-card">
                            <div className="evidence-header">
                              <span className="evidence-type">
                                {ev.evidence_type}
                              </span>
                              <span className="evidence-value">
                                {ev.metric_name}: {ev.metric_value}
                              </span>
                            </div>
                            {ev.description && (
                              <div className="evidence-desc">
                                {ev.description}
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="muted-text">No evidence recorded.</p>
                      )}
                    </div>

                    <div className="detail-section">
                      <span className="detail-label">Status history</span>
                      {selectedRisk.status_history?.length ? (
                        selectedRisk.status_history.map((h) => (
                          <div key={h.history_id} className="history-row">
                            <span>
                              {h.old_status || "open"} →{" "}
                              <strong>{h.new_status}</strong>
                              {" · "}
                              {h.reviewed_by_name || `User #${h.reviewed_by}`}
                            </span>
                            <span className="history-time">
                              {new Date(h.changed_at).toLocaleString([], {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="muted-text">No status changes yet.</p>
                      )}
                    </div>
                  </aside>
                )}
              </div>
            </>
          )}

          {activeTab === "stream" && (
            <>
              <StreamControl onDataInserted={() => loadRisks(true)} />
              <LiveActivityFeed />
            </>
          )}

          {activeTab === "analytics" && (
            <div className="chart-matrix">
              <SeverityDonutChart
                risks={risks}
                activeFilter={severityFilter}
                onSelectSeverity={(sev) => {
                  setSeverityFilter(sev);
                  setActiveTab("queue");
                }}
              />
              <RiskScoreHistogram risks={risks} />
              <EntityBreakdownChart risks={risks} />
              <RiskTimelineChart risks={risks} />
            </div>
          )}

          {activeTab === "audit" && (
            <AuditFeed
              risks={risks}
              onSelectRisk={(id) => {
                handleRiskClick(id);
                setActiveTab("queue");
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
