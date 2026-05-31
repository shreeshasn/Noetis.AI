import React, { useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';

const STATUS_COLORS = {
  drifting: '#ff4d6d',
  at_risk: '#ff8c42',
  learning: '#4f7cff',
  mastered: '#3ddc97',
  unseen: '#2d3748',
};

export default function ConceptGraph({ graphData, conceptResults, selectedConcept, onSelectConcept }) {
  const svgRef = useRef(null);
  const simRef = useRef(null);

  const getConceptStatus = useCallback((nodeId) => {
    if (!conceptResults) return 'unseen';
    const result = conceptResults[nodeId];
    return result ? result.status : 'unseen';
  }, [conceptResults]);

  const getDriftProb = useCallback((nodeId) => {
    if (!conceptResults) return 0;
    return conceptResults[nodeId]?.drift_prob || 0;
  }, [conceptResults]);

  useEffect(() => {
    if (!graphData || !svgRef.current) return;

    const container = svgRef.current.parentElement;
    const W = container.clientWidth || 600;
    const H = container.clientHeight || 400;

    d3.select(svgRef.current).selectAll('*').remove();

    const svg = d3.select(svgRef.current)
      .attr('width', W)
      .attr('height', H);

    // Defs
    const defs = svg.append('defs');

    // Glow filter
    const filter = defs.append('filter').attr('id', 'node-glow');
    filter.append('feGaussianBlur').attr('stdDeviation', '3').attr('result', 'blur');
    const merge = filter.append('feMerge');
    merge.append('feMergeNode').attr('in', 'blur');
    merge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Gradient for edges
    const edgeGrad = defs.append('linearGradient').attr('id', 'edge-grad')
      .attr('gradientUnits', 'userSpaceOnUse');
    edgeGrad.append('stop').attr('offset', '0%').attr('stop-color', '#4f7cff').attr('stop-opacity', 0.3);
    edgeGrad.append('stop').attr('offset', '100%').attr('stop-color', '#00e5c8').attr('stop-opacity', 0.3);

    const g = svg.append('g');

    // Zoom
    const zoom = d3.zoom()
      .scaleExtent([0.3, 3])
      .on('zoom', (e) => g.attr('transform', e.transform));
    svg.call(zoom);

    const nodes = (graphData.nodes || []).map(n => ({ ...n }));
    const edges = (graphData.edges || []).map(e => ({ ...e }));

    // Force simulation
    const sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges)
        .id(d => d.id)
        .distance(80)
        .strength(0.3))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(W / 2, H / 2))
      .force('collision', d3.forceCollide(30));

    simRef.current = sim;

    // Edges
    const link = g.append('g').selectAll('line')
      .data(edges)
      .join('line')
      .attr('stroke', 'url(#edge-grad)')
      .attr('stroke-width', 1.5)
      .attr('opacity', 0.5);

    // Node groups
    const node = g.append('g').selectAll('g')
      .data(nodes)
      .join('g')
      .attr('cursor', 'pointer')
      .call(d3.drag()
        .on('start', (e, d) => {
          if (!e.active) sim.alphaTarget(0.3).restart();
          d.fx = d.x; d.fy = d.y;
        })
        .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
        .on('end', (e, d) => {
          if (!e.active) sim.alphaTarget(0);
          d.fx = null; d.fy = null;
        })
      )
      .on('click', (e, d) => {
        e.stopPropagation();
        onSelectConcept && onSelectConcept(d.id);
      });

    // Pulse ring for drifting concepts
    node.append('circle')
      .attr('r', d => {
        const status = getConceptStatus(d.id);
        return status === 'drifting' ? 20 : 0;
      })
      .attr('fill', 'none')
      .attr('stroke', d => STATUS_COLORS[getConceptStatus(d.id)])
      .attr('stroke-width', 1)
      .attr('opacity', 0.3)
      .each(function(d) {
        const status = getConceptStatus(d.id);
        if (status === 'drifting') {
          d3.select(this).call(pulse => {
            function repeat() {
              pulse.attr('r', 14).attr('opacity', 0.5)
                .transition().duration(1500)
                .attr('r', 26).attr('opacity', 0)
                .on('end', repeat);
            }
            repeat();
          });
        }
      });

    // Main circle
    node.append('circle')
      .attr('r', d => {
        const attempts = conceptResults?.[d.id]?.attempts || 0;
        return 10 + Math.min(attempts / 5, 8);
      })
      .attr('fill', d => {
        const status = getConceptStatus(d.id);
        const color = d3.color(STATUS_COLORS[status]);
        if (color) {
          color.opacity = 0.85;
          return color.toString();
        }
        return STATUS_COLORS[status];
      })
      .attr('stroke', d => selectedConcept === d.id ? '#fff' : STATUS_COLORS[getConceptStatus(d.id)])
      .attr('stroke-width', d => selectedConcept === d.id ? 2.5 : 1)
      .attr('filter', d => {
        const dp = getDriftProb(d.id);
        return dp > 0.5 ? 'url(#node-glow)' : null;
      });

    // Labels
    node.append('text')
      .text(d => d.name?.split(' ')[0] || `C${d.id}`)
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('font-size', 9)
      .attr('font-family', 'DM Sans, sans-serif')
      .attr('font-weight', 600)
      .attr('fill', '#e8eaf6')
      .attr('pointer-events', 'none');

    // Risk percentage badge
    node.append('text')
      .text(d => {
        const dp = getDriftProb(d.id);
        return dp > 0.3 ? `${Math.round(dp * 100)}%` : '';
      })
      .attr('text-anchor', 'middle')
      .attr('dy', '2.2em')
      .attr('font-size', 8)
      .attr('font-family', 'DM Mono, monospace')
      .attr('fill', d => STATUS_COLORS[getConceptStatus(d.id)])
      .attr('pointer-events', 'none');

    sim.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);
      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    // Click on background to deselect
    svg.on('click', () => onSelectConcept && onSelectConcept(null));

    return () => {
      sim.stop();
    };
  }, [graphData, conceptResults, selectedConcept, onSelectConcept, getConceptStatus, getDriftProb]);

  return (
    <svg
      ref={svgRef}
      style={{ width: '100%', height: '100%', display: 'block' }}
    />
  );
}
