import React, { useRef, useEffect } from 'react';
import * as d3 from 'd3';

interface DataPoint {
  time: number;
  target: number;
  current: number;
  output: number;
}

interface PIDVisualizerProps {
  data: DataPoint[];
  currentPosition: number;
  targetPosition: number;
  width: number;
  height: number;
}

const PIDVisualizer: React.FC<PIDVisualizerProps> = ({
  data,
  currentPosition,
  targetPosition,
  width,
  height,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const chartHeight = height * 0.6;
  const simulationHeight = height * 0.4;
  
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 20, right: 30, bottom: 30, left: 40 };
    const chartInnerWidth = width - margin.left - margin.right;
    const chartInnerHeight = chartHeight - margin.top - margin.bottom;

    // --- 1. Real-time Chart (Top Section) ---
    const chartGroup = svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Scales
    // Show last 10 seconds (assuming roughly 600 frames max in buffer or handled by parent)
    const now = data.length > 0 ? data[data.length - 1].time : 0;
    const minTime = Math.max(0, now - 10);
    
    const xScale = d3.scaleLinear()
      .domain([minTime, Math.max(minTime + 10, now)]) 
      .range([0, chartInnerWidth]);

    const yScale = d3.scaleLinear()
      .domain([-2, 12]) // Fixed domain for stability, target usually 0-10
      .range([chartInnerHeight, 0]);

    // Axes
    const xAxis = d3.axisBottom(xScale).ticks(5).tickFormat(d => `${Math.round(Number(d))}s`);
    const yAxis = d3.axisLeft(yScale).ticks(5);

    chartGroup.append("g")
      .attr("transform", `translate(0,${chartInnerHeight})`)
      .call(xAxis)
      .attr("class", "text-slate-400");

    chartGroup.append("g")
      .call(yAxis)
      .attr("class", "text-slate-400");

    // Grid lines
    chartGroup.append("g")
      .attr("class", "grid")
      .call(d3.axisLeft(yScale).ticks(5).tickSize(-chartInnerWidth).tickFormat(() => ""))
      .attr("stroke-opacity", 0.1);

    // Line Generators
    const lineTarget = d3.line<DataPoint>()
      .x(d => xScale(d.time))
      .y(d => yScale(d.target))
      .curve(d3.curveStepAfter);

    const lineCurrent = d3.line<DataPoint>()
      .x(d => xScale(d.time))
      .y(d => yScale(d.current));
      
    // Paths
    chartGroup.append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", "#10b981") // Green Target
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "4,4")
      .attr("d", lineTarget);

    chartGroup.append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", "#3b82f6") // Blue Process Variable
      .attr("stroke-width", 2.5)
      .attr("d", lineCurrent);

    // Legend
    const legend = chartGroup.append("g").attr("transform", `translate(${chartInnerWidth - 100}, 10)`);
    legend.append("line").attr("x1", 0).attr("x2", 15).attr("stroke", "#10b981").attr("stroke-width", 2).attr("stroke-dasharray", "4,4");
    legend.append("text").attr("x", 20).attr("y", 4).text("Target").attr("fill", "#64748b").attr("font-size", "10px");
    
    legend.append("line").attr("x1", 0).attr("x2", 15).attr("y1", 15).attr("y2", 15).attr("stroke", "#3b82f6").attr("stroke-width", 2);
    legend.append("text").attr("x", 20).attr("y", 19).text("Position").attr("fill", "#64748b").attr("font-size", "10px");

    // --- 2. Physics Simulation (Bottom Section) ---
    const simGroup = svg.append("g")
      .attr("transform", `translate(${margin.left}, ${chartHeight + 20})`);
    
    const simWidth = chartInnerWidth;
    const simHeight = simulationHeight - 40;
    
    // Scale for physical world (0 to 10 units mapped to width)
    const posScale = d3.scaleLinear()
      .domain([-2, 12])
      .range([0, simWidth]);

    // Track
    simGroup.append("rect")
      .attr("x", 0)
      .attr("y", simHeight / 2 - 2)
      .attr("width", simWidth)
      .attr("height", 4)
      .attr("fill", "#e2e8f0")
      .attr("rx", 2);
    
    // Ticks on track
    [0, 5, 10].forEach(tick => {
      simGroup.append("line")
        .attr("x1", posScale(tick))
        .attr("x2", posScale(tick))
        .attr("y1", simHeight / 2 - 10)
        .attr("y2", simHeight / 2 + 10)
        .attr("stroke", "#cbd5e1")
        .attr("stroke-width", 1);
        
      simGroup.append("text")
        .attr("x", posScale(tick))
        .attr("y", simHeight / 2 + 25)
        .attr("text-anchor", "middle")
        .attr("class", "text-xs fill-slate-400")
        .text(tick);
    });

    // Target Marker (Flag or Line)
    const targetX = posScale(targetPosition);
    simGroup.append("line")
      .attr("x1", targetX)
      .attr("x2", targetX)
      .attr("y1", 10)
      .attr("y2", simHeight - 10)
      .attr("stroke", "#10b981")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "4,2");
      
    simGroup.append("text")
      .attr("x", targetX)
      .attr("y", 0)
      .attr("text-anchor", "middle")
      .attr("fill", "#10b981")
      .attr("font-size", "12px")
      .attr("font-weight", "bold")
      .text("Target");

    // The Block (Mass)
    const blockX = posScale(currentPosition);
    const blockSize = 30;
    
    // Spring/Connector line (visual feedback of force)
    // We can't easily visualize force vector without clutter, 
    // but we can draw the block.
    
    simGroup.append("rect")
      .attr("x", blockX - blockSize / 2)
      .attr("y", simHeight / 2 - blockSize / 2)
      .attr("width", blockSize)
      .attr("height", blockSize)
      .attr("fill", "#3b82f6")
      .attr("rx", 4)
      .attr("stroke", "#1d4ed8")
      .attr("stroke-width", 2)
      .style("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.1))");

    simGroup.append("text")
      .attr("x", blockX)
      .attr("y", simHeight / 2 + 5)
      .attr("text-anchor", "middle")
      .attr("fill", "white")
      .attr("font-size", "10px")
      .text("PV");

  }, [data, currentPosition, targetPosition, width, height, chartHeight, simulationHeight]);

  return (
    <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
      <svg ref={svgRef} width={width} height={height} className="block w-full" />
    </div>
  );
};

export default PIDVisualizer;