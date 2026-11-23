import { useState, useEffect } from "react";
import { Play, Square, RefreshCw, X, CheckCircle2 } from "lucide-react";
import {
  getSimulationStatus,
  startSimulation,
  stopSimulation,
  triggerBatchGeneration,
} from "../services/api";

const BATCH_SIZES = [20, 50, 100, 250, 500];

export default function StreamControl({ onDataInserted }) {
  const [active, setActive] = useState(false);
  const [generatedCount, setGeneratedCount] = useState(0);
  const [eventsPerSec, setEventsPerSec] = useState(2.0);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [batchCount, setBatchCount] = useState(50);
  const [anomalyRatio, setAnomalyRatio] = useState(0.3);
  const [generating, setGenerating] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const fetchStatus = async () => {
    try {
      const status = await getSimulationStatus();
      setActive(status.active);
      setGeneratedCount(status.events_generated);
      setEventsPerSec(status.events_per_sec);
    } catch (err) {
      console.error("Failed to fetch simulation status", err);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleStream = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      if (active) {
        await stopSimulation();
        setActive(false);
      } else {
        await startSimulation();
        setActive(true);
      }
      if (onDataInserted) onDataInserted();
    } catch (err) {
      console.error("Failed to toggle simulation stream", err);
      setErrorMsg("Could not change the simulator state.");
    } finally {
      setLoading(false);
    }
  };

  const closeModal = () => {
    if (generating) return;
    setModalOpen(false);
    setSuccessMsg("");
    setErrorMsg("");
  };

  const handleGenerateBatch = async () => {
    try {
      setGenerating(true);
      setSuccessMsg("");
      setErrorMsg("");
      const res = await triggerBatchGeneration(batchCount, anomalyRatio);
      setSuccessMsg(`Inserted ${res.inserted_count} sample records.`);
      fetchStatus();
      if (onDataInserted) onDataInserted();
      setTimeout(() => {
        setSuccessMsg("");
        setModalOpen(false);
      }, 1400);
    } catch (err) {
      console.error("Failed to generate batch", err);
      setErrorMsg("Could not insert sample records. Try a smaller batch.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="stream-control">
      <div className="panel stream-bar">
        <div className="stream-status">
          <span className={`status-dot ${active ? "live" : ""}`} />
          <div>
            <div className="stream-state">
              {active ? "Streaming" : "Not streaming"}
            </div>
            <div className="stream-detail">
              {active
                ? `About ${eventsPerSec} events per second`
                : "Start the simulator to add events continuously"}{" "}
              · {generatedCount.toLocaleString()} events generated
            </div>
          </div>
        </div>

        <div className="stream-actions">
          <button
            type="button"
            className="btn"
            onClick={handleToggleStream}
            disabled={loading}
          >
            {active ? <Square size={14} /> : <Play size={14} />}
            {active ? "Stop stream" : "Start stream"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setErrorMsg("");
              setModalOpen(true);
            }}
          >
            Insert sample data
          </button>
        </div>
      </div>

      {errorMsg && !modalOpen && (
        <div className="alert alert-error stream-alert">{errorMsg}</div>
      )}

      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="batch-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 id="batch-modal-title" className="modal-title">
                  Insert sample data
                </h3>
                <p className="modal-subtitle">
                  Adds synthetic transactions and risk events to the database.
                </p>
              </div>
              <button
                type="button"
                className="btn-icon-only"
                onClick={closeModal}
                aria-label="Close"
                disabled={generating}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div className="field-group">
                <span className="field-label">Number of records</span>
                <div className="count-options">
                  {BATCH_SIZES.map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={`count-option ${batchCount === count ? "selected" : ""}`}
                      onClick={() => setBatchCount(count)}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <div className="range-row">
                  <label className="field-label" htmlFor="anomaly-ratio">
                    Share of anomalies
                  </label>
                  <span className="range-value">
                    {Math.round(anomalyRatio * 100)}%
                  </span>
                </div>
                <input
                  id="anomaly-ratio"
                  type="range"
                  min="0.05"
                  max="0.8"
                  step="0.05"
                  value={anomalyRatio}
                  onChange={(e) => setAnomalyRatio(parseFloat(e.target.value))}
                  className="range-input"
                />
                <p className="field-help">
                  Higher values create more risk events, which makes the queue
                  more interesting.
                </p>
              </div>

              {successMsg && (
                <div className="alert alert-success">
                  <CheckCircle2 size={15} />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="alert alert-error">
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn"
                onClick={closeModal}
                disabled={generating}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleGenerateBatch}
                disabled={generating}
              >
                {generating ? (
                  <>
                    <RefreshCw size={14} className="spin" />
                    Inserting…
                  </>
                ) : (
                  `Insert ${batchCount} records`
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
