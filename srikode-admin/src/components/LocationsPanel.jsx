import { useState, useEffect, useMemo } from "react";
import { ComposableMap, Geographies, Geography, ZoomableGroup, Sphere, Graticule } from "react-simple-maps";
import { Globe, Loader2, Plus, Minus, RotateCcw, ShieldCheck } from "lucide-react";
import axiosInstance from "../api/axiosInstance.js";
import { getCountryInfo, findCountryDataByGeo } from "../utils/countryData.js";

// World map shapes, bundled in the public folder so the map loads instantly
const LOCAL_GEO_URL = "/countries-110m.json";

/** World map, top countries and cities, and continents (all-time view counts). Used in the Locations tab of Analytics. */
export default function LocationsPanel() {
  const [data, setData] = useState({ countryViews: [], cityViews: [] });
  const [loading, setLoading] = useState(true);
  const [demographicTab, setDemographicTab] = useState("countries"); // 'countries' | 'cities'

  // Map position
  const [mapZoom, setMapZoom] = useState(1);
  const [mapCenter, setMapCenter] = useState([0, 15]);
  const [hoveredCountry, setHoveredCountry] = useState(null);

  useEffect(() => {
    let alive = true;
    axiosInstance
      .get("/blogs/admin/analytics")
      .then((res) => {
        if (alive && res?.data) setData({ countryViews: res.data.countryViews || [], cityViews: res.data.cityViews || [] });
      })
      .catch((err) => console.error("Failed to load locations:", err))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const { countryMap, totalViews, countryList, continentStats } = useMemo(() => {
    const cMap = {};
    let total = 0;

    (data.countryViews || []).forEach((c) => {
      const code = c.country || c._id;
      const views = Number(c.views) || 0;
      total += views;
      const info = getCountryInfo(code);

      // Accumulate views properly if multiple records map to the same country code
      if (cMap[info.code]) {
        cMap[info.code].views += views;
      } else {
        cMap[info.code] = {
          ...info,
          rawCode: code,
          views,
        };
      }
    });

    const finalTotal = total;

    const list = Object.values(cMap)
      .sort((a, b) => b.views - a.views)
      .map((item, idx) => ({
        ...item,
        rank: idx + 1,
        percentage: finalTotal > 0 ? ((item.views / finalTotal) * 100).toFixed(1) : "0.0",
      }));

    // Group views by continent
    const continents = {};
    list.forEach((item) => {
      const cont = item.continent || "Other";
      continents[cont] = (continents[cont] || 0) + item.views;
    });

    return {
      countryMap: cMap,
      totalViews: finalTotal,
      countryList: list,
      continentStats: Object.entries(continents).map(([name, count]) => ({
        name,
        count,
        percent: finalTotal > 0 ? ((count / finalTotal) * 100).toFixed(1) : "0.0",
      })),
    };
  }, [data.countryViews]);

  // 3. Process City Demographics
  const cityList = useMemo(() => {
    return (data.cityViews || []).map((item, idx) => {
      const countryInfo = getCountryInfo(item.country);
      return {
        city: item.city,
        countryCode: countryInfo.code,
        countryName: countryInfo.name,
        flag: countryInfo.flag,
        views: item.views,
        rank: idx + 1,
        percentage: totalViews > 0 ? ((item.views / totalViews) * 100).toFixed(1) : "0.0",
      };
    });
  }, [data.cityViews, totalViews]);

  // Zoom handlers
  const handleZoomIn = () => setMapZoom((z) => Math.min(z * 1.4, 5));
  const handleZoomOut = () => setMapZoom((z) => Math.max(z / 1.4, 0.8));
  const handleResetZoom = () => {
    setMapZoom(1);
    setMapCenter([0, 15]);
  };

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3">
        <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
        <p className="text-sm font-semibold text-slate-500">Loading locations...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── WORLD METRICS SECTION ───────────────────────────────── */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* World Map Interactive Visualizer */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm lg:col-span-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <Globe className="h-5 w-5 text-blue-600" />
                  World map
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Where your page views come from, all time. Darker means more views.
                </p>
              </div>

              {/* Map Zoom Controls */}
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={handleZoomIn}
                  title="Zoom In"
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-2xs transition cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleZoomOut}
                  title="Zoom Out"
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-2xs transition cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetZoom}
                  title="Reset Position"
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-2xs transition cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Privacy notice banner */}
            <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-700">
              <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600" />
              <span>
                <strong>Privacy:</strong> the country and city come from the visitor's network location. IP addresses are never stored.
              </span>
            </div>

            {/* Map Canvas with Interactive Geo Shading */}
            <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-2 shadow-inner">
              <ComposableMap
                projectionConfig={{ scale: 145, center: [0, 15] }}
                width={800}
                height={400}
                className="w-full h-auto select-none"
              >
                <ZoomableGroup
                  zoom={mapZoom}
                  center={mapCenter}
                  onMoveEnd={({ coordinates, zoom }) => {
                    setMapCenter(coordinates);
                    setMapZoom(zoom);
                  }}
                  maxZoom={5}
                  minZoom={0.8}
                >
                  <Sphere stroke="#1e293b" strokeWidth={0.5} fill="#090d16" />
                  <Graticule stroke="#1e293b" strokeWidth={0.4} />
                  <Geographies geography={LOCAL_GEO_URL}>
                    {({ geographies }) =>
                      geographies.map((geo) => {
                        const countryData = findCountryDataByGeo(geo, countryMap);
                        const views = countryData ? countryData.views : 0;

                        // Density-based choropleth shading
                        let fill = "#1e293b"; // base slate dark land
                        if (countryData && totalViews > 0) {
                          const ratio = views / totalViews;
                          if (ratio >= 0.35) fill = "#2563eb"; // Highest: Vibrant Blue
                          else if (ratio >= 0.15) fill = "#3b82f6"; // High: Medium Blue
                          else if (ratio >= 0.05) fill = "#60a5fa"; // Medium: Light Blue
                          else fill = "#93c5fd"; // Lowest: Subtle Blue
                        }

                        return (
                          <Geography
                            key={geo.rsmKey}
                            geography={geo}
                            fill={fill}
                            stroke="#0f172a"
                            strokeWidth={0.5}
                            onMouseEnter={() => setHoveredCountry({ geo, countryData })}
                            onMouseLeave={() => setHoveredCountry(null)}
                            style={{
                              default: { outline: "none", transition: "fill 200ms" },
                              hover: {
                                fill: countryData ? "#38bdf8" : "#334155",
                                outline: "none",
                                cursor: countryData ? "pointer" : "default",
                              },
                              pressed: { outline: "none" },
                            }}
                          />
                        );
                      })
                    }
                  </Geographies>
                </ZoomableGroup>
              </ComposableMap>

              {/* Floating Tooltip Card */}
              {hoveredCountry && (
                <div className="pointer-events-none absolute bottom-4 left-4 rounded-xl border border-slate-700 bg-slate-900/90 p-3 shadow-2xl backdrop-blur-md text-white z-10 transition-all animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{hoveredCountry.countryData?.flag || "🌐"}</span>
                    <div>
                      <p className="text-sm font-bold text-white leading-tight">
                        {hoveredCountry.countryData?.name || hoveredCountry.geo.properties.name}
                      </p>
                      <p className="text-[11px] font-medium text-slate-400">
                        {hoveredCountry.countryData
                          ? `${hoveredCountry.countryData.views} page views (${hoveredCountry.countryData.percentage || ((hoveredCountry.countryData.views / totalViews) * 100).toFixed(1)}%)`
                          : "No recorded visits yet"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Choropleth Legend */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">Views:</span>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-xs bg-[#1e293b] border border-slate-700" title="0 views" />
                <span className="text-[10px]">None</span>
                <span className="h-3 w-3 rounded-xs bg-[#93c5fd]" title="1-5% traffic" />
                <span className="h-3 w-3 rounded-xs bg-[#60a5fa]" title="5-15% traffic" />
                <span className="h-3 w-3 rounded-xs bg-[#3b82f6]" title="15-35% traffic" />
                <span className="h-3 w-3 rounded-xs bg-[#2563eb]" title="35%+ traffic" />
                <span className="text-[10px]">High</span>
              </div>
            </div>

            <span className="text-slate-400 text-[11px]">
              Pan or drag the map &bull; Use zoom buttons or mouse wheel
            </span>
          </div>
        </div>

        {/* Right: Top Countries Leaderboard */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-4 mb-4 gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-800">Top Locations</h3>
                <p className="text-xs text-slate-500">Ranked by page views</p>
              </div>

              {/* Toggle countries vs cities */}
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setDemographicTab("countries")}
                  className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
                    demographicTab === "countries" ? "bg-white text-blue-600 shadow-2xs font-bold" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Countries ({countryList.length})
                </button>
                {cityList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDemographicTab("cities")}
                    className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
                      demographicTab === "cities" ? "bg-white text-blue-600 shadow-2xs font-bold" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Cities ({cityList.length})
                  </button>
                )}
              </div>
            </div>

            {demographicTab === "countries" ? (
              countryList.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center text-slate-400 gap-2">
                  <Globe className="h-8 w-8 text-slate-300" />
                  <p className="text-sm">No locations recorded yet.</p>
                </div>
              ) : (
                <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
                  {countryList.map((c) => (
                    <div
                      key={c.code || c.name}
                      className="group rounded-xl border border-slate-100 bg-slate-50/50 p-3 hover:bg-slate-50 hover:border-blue-200 transition"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shadow-2xs">
                            #{c.rank}
                          </span>
                          <span className="text-base shrink-0">{c.flag}</span>
                          <span className="text-sm font-bold text-slate-700 truncate group-hover:text-blue-600 transition">
                            {c.name}
                          </span>
                        </div>
                        <div className="text-right shrink-0 pl-2">
                          <span className="text-sm font-black text-slate-800">{c.views.toLocaleString()}</span>
                          <span className="ml-1 text-[11px] font-semibold text-slate-400">({c.percentage}%)</span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(3, parseFloat(c.percentage)))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              cityList.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center text-slate-400 gap-2">
                  <Globe className="h-8 w-8 text-slate-300" />
                  <p className="text-sm">No cities recorded yet.</p>
                </div>
              ) : (
                <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
                  {cityList.map((c) => (
                    <div
                      key={`${c.city}-${c.countryCode}`}
                      className="group rounded-xl border border-slate-100 bg-slate-50/50 p-3 hover:bg-slate-50 hover:border-blue-200 transition"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shadow-2xs">
                            #{c.rank}
                          </span>
                          <span className="text-base shrink-0">{c.flag}</span>
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-slate-700 truncate group-hover:text-blue-600 transition block">
                              {c.city}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {c.countryName}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0 pl-2">
                          <span className="text-sm font-black text-slate-800">{c.views.toLocaleString()}</span>
                          <span className="ml-1 text-[11px] font-semibold text-slate-400">({c.percentage}%)</span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(3, parseFloat(c.percentage)))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>

          {/* Continents Mini Distribution */}
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              By continent
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {continentStats.map((item) => (
                <div key={item.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100">
                  <span className="text-slate-600 font-medium truncate">{item.name}</span>
                  <span className="font-bold text-blue-600 ml-1">{item.percent}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
