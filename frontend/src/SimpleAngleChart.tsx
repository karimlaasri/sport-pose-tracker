type SimpleAngleChartProps = {
  data: { t_ms: number; leftKnee: number | null; rightKnee: number | null }[];
  width?: number;
  height?: number;
};

function SimpleAngleChart({
  data,
  width = 700,
  height = 260,
}: SimpleAngleChartProps) {
  if (!data.length) return null;

  const padding = { top: 20, right: 20, bottom: 30, left: 40 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const validLeft = data.filter((d) => d.leftKnee != null);
  const validRight = data.filter((d) => d.rightKnee != null);

  const minT = data[0]?.t_ms ?? 0;
  const maxT = data[data.length - 1]?.t_ms ?? 1;
  const timeRange = Math.max(1, maxT - minT);

  const x = (t: number) => padding.left + ((t - minT) / timeRange) * innerW;
  const y = (angle: number) => padding.top + ((180 - angle) / 180) * innerH;

  const buildPath = (points: { t_ms: number; value: number }[]) =>
    points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${x(p.t_ms)} ${y(p.value)}`)
      .join(" ");

  const leftPath = buildPath(
    validLeft.map((d) => ({
      t_ms: d.t_ms,
      value: d.leftKnee as number,
    }))
  );

  const rightPath = buildPath(
    validRight.map((d) => ({
      t_ms: d.t_ms,
      value: d.rightKnee as number,
    }))
  );

  return (
    <div style={{ marginTop: 24 }}>
      <h3 style={{ marginBottom: 12 }}>Knee Angles Over Time</h3>

      <svg
        width="100%"
        viewBox={`0 0 ${width} ${height}`}
        style={{
          border: "1px solid #ccc",
          borderRadius: 8,
          background: "#fff",
        }}
      >
        <line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left}
          y2={padding.top + innerH}
          stroke="black"
        />
        <line
          x1={padding.left}
          y1={padding.top + innerH}
          x2={padding.left + innerW}
          y2={padding.top + innerH}
          stroke="black"
        />

        {[0, 45, 90, 135, 180].map((angle) => (
          <g key={angle}>
            <line
              x1={padding.left}
              y1={y(angle)}
              x2={padding.left + innerW}
              y2={y(angle)}
              stroke="#ddd"
            />
            <text x={8} y={y(angle) + 4} fontSize="12">
              {angle}°
            </text>
          </g>
        ))}

        <path d={leftPath} fill="none" stroke="#2563eb" strokeWidth="2" />
        <path d={rightPath} fill="none" stroke="#dc2626" strokeWidth="2" />

        <text x={width / 2} y={height - 5} fontSize="12" textAnchor="middle">
          Time (ms)
        </text>
        <text
          x={14}
          y={height / 2}
          fontSize="12"
          textAnchor="middle"
          transform={`rotate(-90 14 ${height / 2})`}
        >
          Angle (°)
        </text>

        <text x={width - 140} y={20} fontSize="12" fill="#2563eb">
          Left Knee
        </text>
        <text x={width - 70} y={20} fontSize="12" fill="#dc2626">
          Right Knee
        </text>
      </svg>
    </div>
  );
}

export default SimpleAngleChart;