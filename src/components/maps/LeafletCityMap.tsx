import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { CivicIncident, GeographicHotspot, PriorityLevel } from '../../types/civic';
import { CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS } from '../../types/civic';

interface LeafletCityMapProps {
  center: [number, number];
  zoom?: number;
  incidents: CivicIncident[];
  hotspots?: GeographicHotspot[];
  pickMode?: boolean;
  pickedCoords?: [number, number] | null;
  pickedAccuracyMeters?: number | null;
  pickedZoom?: number | null;
  onPickCoords?: (lat: number, lng: number) => void;
  onSelectIncident?: (incident: CivicIncident) => void;
  heightClass?: string;
}

const PRIORITY_HEX: Record<PriorityLevel, string> = {
  critical: '#EF4444',
  high: '#F59E0B',
  medium: '#38BDF8',
  low: '#22C55E',
  unassigned: '#94A3B8',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function LeafletCityMap({
  center,
  zoom = 13,
  incidents,
  hotspots = [],
  pickMode = false,
  pickedCoords = null,
  pickedAccuracyMeters = null,
  pickedZoom = null,
  onPickCoords,
  onSelectIncident,
  heightClass = 'h-[460px]',
}: LeafletCityMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.CircleMarker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
      zoomControl: true,
    });

    // Keyless OpenStreetMap tiles (styled dark via CSS filter on .leaflet-tile-pane)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      pickerMarkerRef.current = null;
      accuracyCircleRef.current = null;
    };
  }, []);

  // Handle pick-mode clicks
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handler = (e: L.LeafletMouseEvent) => {
      if (pickMode && onPickCoords) {
        onPickCoords(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    };

    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [pickMode, onPickCoords]);

  // Update exact pin, GPS accuracy ring, and smooth zoom when coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pickedCoords) {
      if (!pickerMarkerRef.current) {
        pickerMarkerRef.current = L.circleMarker(pickedCoords, {
          radius: 8,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#22D3EE',
          fillOpacity: 1,
        }).addTo(map);
      } else {
        pickerMarkerRef.current.setLatLng(pickedCoords);
      }
      pickerMarkerRef.current.bringToFront();

      if (pickedAccuracyMeters && pickedAccuracyMeters > 0) {
        if (!accuracyCircleRef.current) {
          accuracyCircleRef.current = L.circle(pickedCoords, {
            radius: pickedAccuracyMeters,
            color: '#22D3EE',
            weight: 1.5,
            opacity: 0.7,
            fillColor: '#22D3EE',
            fillOpacity: 0.14,
            interactive: false,
          }).addTo(map);
        } else {
          accuracyCircleRef.current.setLatLng(pickedCoords);
          accuracyCircleRef.current.setRadius(pickedAccuracyMeters);
        }
      } else if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }

      const targetZoom = pickedZoom && pickedZoom > 0 ? pickedZoom : Math.max(map.getZoom(), 16);
      map.flyTo(pickedCoords, targetZoom, { animate: true, duration: 0.65 });
    }
  }, [pickedCoords, pickedAccuracyMeters, pickedZoom]);

  // Render hotspots and clustered incident markers
  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    for (const hs of hotspots) {
      L.circle([hs.latitude, hs.longitude], {
        radius: hs.radiusMeters,
        color: '#22D3EE',
        weight: 1,
        opacity: 0.45,
        fillColor: '#0EA5E9',
        fillOpacity: 0.1,
      })
        .bindTooltip(
          `${escapeHtml(hs.areaName)} · ${hs.incidentCount} linked incidents`,
          { direction: 'top' }
        )
        .addTo(group);
    }

    // Simple proximity clustering at lower zoom levels
    const currentZoom = map.getZoom();
    const shouldCluster = currentZoom <= 13 && incidents.length > 3;
    const visited = new Set<string>();

    const renderClusterOrPoint = () => {
      group.clearLayers();

      for (const hs of hotspots) {
        L.circle([hs.latitude, hs.longitude], {
          radius: hs.radiusMeters,
          color: '#22D3EE',
          weight: 1,
          opacity: 0.45,
          fillColor: '#0EA5E9',
          fillOpacity: 0.1,
        })
          .bindTooltip(`${escapeHtml(hs.areaName)} · ${hs.incidentCount} incidents`, {
            direction: 'top',
          })
          .addTo(group);
      }

      visited.clear();
      for (const inc of incidents) {
        if (visited.has(inc.incidentId)) continue;
        const clusterMembers = [inc];
        visited.add(inc.incidentId);

        if (shouldCluster && map.getZoom() <= 13) {
          const p1 = map.latLngToContainerPoint([inc.latitude, inc.longitude]);
          for (const other of incidents) {
            if (visited.has(other.incidentId)) continue;
            const p2 = map.latLngToContainerPoint([other.latitude, other.longitude]);
            const distPx = Math.hypot(p1.x - p2.x, p1.y - p2.y);
            if (distPx < 36) {
              clusterMembers.push(other);
              visited.add(other.incidentId);
            }
          }
        }

        if (clusterMembers.length > 1) {
          const avgLat = clusterMembers.reduce((s, m) => s + m.latitude, 0) / clusterMembers.length;
          const avgLng = clusterMembers.reduce((s, m) => s + m.longitude, 0) / clusterMembers.length;
          const hasCritical = clusterMembers.some((m) => m.priority === 'critical');
          const icon = L.divIcon({
            className: 'civicflow-cluster-icon',
            html: `<div style="width:32px;height:32px;border-radius:9999px;background:${
              hasCritical ? 'rgba(239,68,68,0.9)' : 'rgba(37,99,235,0.9)'
            };border:2px solid #F8FAFC;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;font-family:IBM Plex Mono,monospace;">${
              clusterMembers.length
            }</div>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          });
          L.marker([avgLat, avgLng], { icon })
            .bindPopup(
              `<div style="min-width:190px;font-size:12px;line-height:1.5;">
                <strong style="color:#F8FAFC;">${clusterMembers.length} clustered incidents</strong><br/>
                <span style="color:#94A3B8;">Zoom in to inspect individual pins.</span>
              </div>`
            )
            .addTo(group);
        } else {
          const color = inc.status === 'resolved' ? '#22C55E' : PRIORITY_HEX[inc.priority];
          const marker = L.circleMarker([inc.latitude, inc.longitude], {
            radius: inc.priority === 'critical' ? 9 : 7,
            color: '#F8FAFC',
            weight: 1.5,
            fillColor: color,
            fillOpacity: 0.92,
          });

          const safeTitle = escapeHtml(inc.title);
          const safeId = escapeHtml(inc.incidentId);
          const safeArea = escapeHtml(inc.areaName || inc.address);
          const safeCategory = escapeHtml(CATEGORY_LABELS[inc.category] || inc.category);
          const safePriority = escapeHtml(PRIORITY_LABELS[inc.priority] || inc.priority);
          const safeStatus = escapeHtml(STATUS_LABELS[inc.status] || inc.status);

          marker.bindPopup(
            `<div style="min-width:210px;font-size:12px;line-height:1.45;">
              <div style="color:#22D3EE;font-family:IBM Plex Mono,monospace;font-size:11px;margin-bottom:2px;">${safeId}</div>
              <div style="color:#F8FAFC;font-weight:600;margin-bottom:4px;">${safeTitle}</div>
              <div style="color:#94A3B8;margin-bottom:4px;">${safeCategory} · ${safePriority} · ${safeStatus}</div>
              <div style="color:#64748B;font-size:11px;">${safeArea}</div>
              ${
                inc.isDemo
                  ? '<div style="color:#FBBF24;font-size:10px;margin-top:4px;">DEMO RECORD — Fictional coordinate</div>'
                  : ''
              }
            </div>`
          );

          if (onSelectIncident) {
            marker.on('click', () => onSelectIncident(inc));
          }
          marker.addTo(group);
        }
      }
    };

    renderClusterOrPoint();
    map.on('zoomend', renderClusterOrPoint);
    return () => {
      map.off('zoomend', renderClusterOrPoint);
    };
  }, [incidents, hotspots, onSelectIncident]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#1E2E4E] z-0`}
      aria-label={pickMode ? 'Click map to select issue coordinates' : 'Interactive city incident map'}
    />
  );
}
