import React, { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import { Complex } from '../utils/math';

interface Point extends Complex {
  id: string;
  type?: 'zero' | 'pole';
}

interface ComplexPlaneProps {
  type: 'z-plane' | 'w-plane';
  width: number;
  height: number;
  points?: Point[]; // Movable zeros/poles for Z-plane
  staticPath?: Complex[]; // The contour path
  movingPoint?: Complex; // The current animated point
  onPointDrag?: (id: string, newPos: Complex) => void;
  domain?: [number, number]; // x-axis domain, e.g., [-3, 3]
  title: string;
}

const ComplexPlane: React.FC<ComplexPlaneProps> = ({
  type,
  width,
  height,
  points = [],
  staticPath = [],
  movingPoint,
  onPointDrag,
  domain = [-3, 3],
  title,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  
  // Scales
  const xScale = d3.scaleLinear().domain(domain).range([0, width]);
  const yScale = d3.scaleLinear().domain(domain).range([height, 0]);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove(); // Clear previous render

    // --- Grid & Axes ---
    const drawGrid = () => {
      const ticks = xScale.ticks(10);
      
      // Grid lines
      svg.append("g")
        .attr("class", "grid")
        .selectAll("line")
        .data(ticks).enter().append("line")
        .attr("x1", d => xScale(d)).attr("x2", d => xScale(d))
        .attr("y1", 0).attr("y2", height)
        .attr("stroke", "#e2e8f0").attr("stroke-width", 1);

      svg.append("g")
        .attr("class", "grid")
        .selectAll("line")
        .data(ticks).enter().append("line")
        .attr("x1", 0).attr("x2", width)
        .attr("y1", d => yScale(d)).attr("y2", d => yScale(d))
        .attr("stroke", "#e2e8f0").attr("stroke-width", 1);

      // Main Axes
      svg.append("line")
        .attr("x1", 0).attr("x2", width)
        .attr("y1", yScale(0)).attr("y2", yScale(0))
        .attr("stroke", "#64748b").attr("stroke-width", 2);
      
      svg.append("line")
        .attr("x1", xScale(0)).attr("x2", xScale(0))
        .attr("y1", 0).attr("y2", height)
        .attr("stroke", "#64748b").attr("stroke-width", 2);
    };

    drawGrid();

    // --- Path (Contour or Image) ---
    if (staticPath.length > 0) {
      const lineGenerator = d3.line<Complex>()
        .x(d => xScale(d.re))
        .y(d => yScale(d.im))
        .curve(d3.curveLinear); // Linear is fine for high sample count

      svg.append("path")
        .datum(staticPath)
        .attr("fill", "none")
        .attr("stroke", type === 'z-plane' ? "#8b5cf6" : "#f97316") // Violet for Z, Orange for W
        .attr("stroke-width", 2.5)
        .attr("d", lineGenerator)
        .attr("opacity", 0.8);
      
      // If W-plane, mark the origin clearly
      if (type === 'w-plane') {
         svg.append("circle")
          .attr("cx", xScale(0))
          .attr("cy", yScale(0))
          .attr("r", 3)
          .attr("fill", "#000");
      }
    }

    // --- Movable Points (Zeros/Poles in Z-plane) ---
    if (points.length > 0) {
      const dragBehavior = d3.drag<SVGGElement, Point>()
        .on("drag", function(event, d) {
          if (!onPointDrag) return;
          const newX = xScale.invert(event.x);
          const newY = yScale.invert(event.y);
          // Clamp to reasonable domain to prevent getting lost
          const clampedX = Math.max(domain[0], Math.min(domain[1], newX));
          const clampedY = Math.max(domain[0], Math.min(domain[1], newY));
          
          d3.select(this)
            .attr("transform", `translate(${xScale(clampedX)},${yScale(clampedY)})`);
          
          onPointDrag(d.id, { re: clampedX, im: clampedY });
        });

      const pointGroups = svg.selectAll(".interactive-point")
        .data(points)
        .enter()
        .append("g")
        .attr("class", "interactive-point")
        .attr("transform", d => `translate(${xScale(d.re)},${yScale(d.im)})`)
        .style("cursor", onPointDrag ? "grab" : "default");
        
      if (onPointDrag) {
        pointGroups.call(dragBehavior);
      }

      // Draw Poles (X shape)
      pointGroups.filter(d => d.type === 'pole').each(function() {
        const s = d3.select(this);
        const size = 6;
        s.append("line").attr("x1", -size).attr("y1", -size).attr("x2", size).attr("y2", size).attr("stroke", "#ef4444").attr("stroke-width", 3);
        s.append("line").attr("x1", size).attr("y1", -size).attr("x2", -size).attr("y2", size).attr("stroke", "#ef4444").attr("stroke-width", 3);
      });

      // Draw Zeros (Circle)
      pointGroups.filter(d => d.type === 'zero').append("circle")
        .attr("r", 6)
        .attr("fill", "#22c55e")
        .attr("stroke", "#fff")
        .attr("stroke-width", 2);
    }

    // --- Moving Tracer Point ---
    if (movingPoint) {
       svg.append("circle")
        .attr("cx", xScale(movingPoint.re))
        .attr("cy", yScale(movingPoint.im))
        .attr("r", 6)
        .attr("fill", type === 'z-plane' ? "#8b5cf6" : "#f97316")
        .attr("stroke", "#fff")
        .attr("stroke-width", 2)
        .style("filter", "drop-shadow(0px 0px 4px rgba(0,0,0,0.3))");
    }

  }, [width, height, points, staticPath, movingPoint, type, domain, onPointDrag]);

  return (
    <div className="relative bg-white rounded-xl shadow-md overflow-hidden border border-slate-200">
      <div className="absolute top-3 left-3 bg-white/90 px-3 py-1 rounded-md text-sm font-semibold text-slate-700 shadow-sm border border-slate-100 z-10">
        {title}
      </div>
      <svg ref={svgRef} width={width} height={height} className="block" />
    </div>
  );
};

export default ComplexPlane;