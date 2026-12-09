import {
  SeverityDonutChart,
  RiskScoreHistogram,
  EntityBreakdownChart,
  RiskTimelineChart,
} from "./AnalystCharts";

export default function AnalyticsDashboard({
  risks,
  severityFilter,
  onSelectSeverity,
}) {
  return (
    <div className="chart-matrix">
      <SeverityDonutChart
        risks={risks}
        activeFilter={severityFilter}
        onSelectSeverity={onSelectSeverity}
      />
      <RiskScoreHistogram risks={risks} />
      <EntityBreakdownChart risks={risks} />
      <RiskTimelineChart risks={risks} />
    </div>
  );
}
