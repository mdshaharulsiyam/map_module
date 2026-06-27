import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/use-theme';

const WebViewComponent = WebView as any;

const ROUTE_POINTS = {
  start: { latitude: 23.7937, longitude: 90.4066 },
  end: { latitude: 23.7330, longitude: 90.4172 },
};

type MapTypeOption = {
  id: string;
  label: string;
  url: string;
};

const MAP_TYPES: MapTypeOption[] = [
  {
    id: 'standard',
    label: 'Standard',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  },
  {
    id: 'cycle',
    label: 'Cycle Map',
    url: 'https://{s}.tile.thunderforest.com/cycle/{z}/{x}/{y}.png?apikey=3b313ef0f9464d2698ad4422e11894d8',
  },
  {
    id: 'topo',
    label: 'Topo Map',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
  },
];

export function TrackingMap() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const webViewRef = useRef<any>(null);
  
  const [selectedMapType, setSelectedMapType] = useState<MapTypeOption>(MAP_TYPES[0]);
  const [showTypeSelector, setShowTypeSelector] = useState(false);
  const [isSimulating, setIsSimulating] = useState(true);
  const [trackingInfo, setTrackingInfo] = useState<{ speed: string; progress: string; status: string }>({
    speed: '0 km/h',
    progress: '0%',
    status: 'Ready to track',
  });
  const selectorAnim = useRef(new Animated.Value(0)).current;

  const toggleTypeSelector = () => {
    const toValue = showTypeSelector ? 0 : 1;
    setShowTypeSelector(!showTypeSelector);
    Animated.spring(selectorAnim, {
      toValue,
      useNativeDriver: true,
      tension: 60,
      friction: 10,
    }).start();
  };

  const toggleMode = () => {
    const nextMode = !isSimulating;
    setIsSimulating(nextMode);
    webViewRef.current?.injectJavaScript(`toggleTrackingMode(${nextMode});`);
  };

  const zoomIn = () => {
    webViewRef.current?.injectJavaScript('zoomIn();');
  };

  const zoomOut = () => {
    webViewRef.current?.injectJavaScript('zoomOut();');
  };

  const changeMapStyle = (type: MapTypeOption) => {
    setSelectedMapType(type);
    webViewRef.current?.injectJavaScript(`setMapStyle('${type.url}');`);
    toggleTypeSelector();
  };

  const onMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'TRACKING_UPDATE') {
        setTrackingInfo({
          speed: data.speed,
          progress: data.progress,
          status: data.status,
        });
      }
    } catch (e) {
      console.log('Error parsing WebView message', e);
    }
  };

  const selectorTranslateY = selectorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 0],
  });

  const selectorOpacity = selectorAnim;

  const mapHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>
        body { padding: 0; margin: 0; background-color: ${isDark ? '#0F1423' : '#F4F5F7'}; }
        html, body, #map { height: 100%; width: 100vw; }
        .leaflet-control-zoom { display: none !important; }
        .leaflet-control-attribution { display: none !important; }
        .leaflet-tile-container {
          filter: ${isDark ? 'invert(1) hue-rotate(180deg) brightness(0.9) contrast(1.2)' : 'none'};
        }
        .custom-tooltip {
          background-color: ${isDark ? '#1E293B' : '#FFFFFF'} !important;
          color: ${isDark ? '#F1F5F9' : '#0F172A'} !important;
          border: 1px solid ${isDark ? '#334155' : '#E2E8F0'} !important;
          border-radius: 8px !important;
          font-family: system-ui, sans-serif !important;
          font-size: 11px !important;
          font-weight: 600 !important;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06) !important;
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map', {
          zoomControl: false,
          attributionControl: false
        }).setView([23.7634, 90.4119], 12);

        var currentTileLayer = L.tileLayer('${selectedMapType.url}', {
          maxZoom: 19,
          crossOrigin: true
        }).addTo(map);

        var startIcon = L.divIcon({
          html: '<div style="background-color: #10B981; width: 14px; height: 14px; border-radius: 50%; border: 3.5px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.3);"></div>',
          className: 'custom-pin-start',
          iconSize: [21, 21],
          iconAnchor: [10.5, 10.5]
        });

        var endIcon = L.divIcon({
          html: '<div style="background-color: #EF4444; width: 14px; height: 14px; border-radius: 50%; border: 3.5px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.3);"></div>',
          className: 'custom-pin-end',
          iconSize: [21, 21],
          iconAnchor: [10.5, 10.5]
        });

        var userIcon = L.divIcon({
          html: '<div style="background-color: #3B82F6; width: 18px; height: 18px; border-radius: 50%; border: 3.5px solid white; box-shadow: 0 0 15px rgba(59,130,246,0.9); transition: all 0.3s ease;"></div>',
          className: 'custom-pin-user',
          iconSize: [25, 25],
          iconAnchor: [12.5, 12.5]
        });

        var start = [${ROUTE_POINTS.start.latitude}, ${ROUTE_POINTS.start.longitude}];
        var end = [${ROUTE_POINTS.end.latitude}, ${ROUTE_POINTS.end.longitude}];
        
        L.marker(start, { icon: startIcon }).addTo(map).bindTooltip('Start: Banani', { className: 'custom-tooltip' });
        L.marker(end, { icon: endIcon }).addTo(map).bindTooltip('End: Motijheel', { className: 'custom-tooltip' });

        var userMarker = L.marker(start, { icon: userIcon }).addTo(map).bindTooltip('<b>User Location</b>', { permanent: true, direction: 'top', className: 'custom-tooltip' });

        var routeCoords = [];
        var simInterval;
        var watchId;
        var simIndex = 0;
        var isSimulating = true;

        // Fetch route
        var url = 'https://router.project-osrm.org/route/v1/driving/' + start[1] + ',' + start[0] + ';' + end[1] + ',' + end[0] + '?geometries=geojson&overview=full';
        fetch(url)
          .then(function(res) { return res.json(); })
          .then(function(data) {
            if (data.routes && data.routes.length > 0) {
              var route = data.routes[0];
              // Parse GeoJSON coordinates (lon, lat) to Leaflet (lat, lon)
              routeCoords = route.geometry.coordinates.map(function(c) {
                return [c[1], c[0]];
              });

              // Draw path
              L.geoJSON(route.geometry, {
                style: { color: '#8B5CF6', weight: 5, opacity: 0.5 }
              }).addTo(map);

              // Fit bounds
              map.fitBounds(L.latLngBounds([start, end]), { padding: [50, 50] });

              // Start default Simulation
              startSimulation();
            }
          });

        function sendTrackingUpdate(speed, progress, status) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'TRACKING_UPDATE',
            speed: speed,
            progress: progress,
            status: status
          }));
        }

        // SIMULATION MODE
        function startSimulation() {
          stopRealTracking();
          clearInterval(simInterval);
          simInterval = setInterval(function() {
            if (routeCoords.length === 0) return;
            var pos = routeCoords[simIndex];
            userMarker.setLatLng(pos);
            map.panTo(pos);

            var pct = Math.round((simIndex / (routeCoords.length - 1)) * 100);
            sendTrackingUpdate('48 km/h', pct + '%', 'Simulating movement along route');

            simIndex = (simIndex + 1) % routeCoords.length;
          }, 1000);
        }

        function stopSimulation() {
          clearInterval(simInterval);
        }

        // REAL GPS WATCH MODE
        function startRealTracking() {
          stopSimulation();
          if (navigator.geolocation) {
            watchId = navigator.geolocation.watchPosition(
              function(position) {
                var lat = position.coords.latitude;
                var lng = position.coords.longitude;
                var speedVal = position.coords.speed; // in m/s
                var speedKm = speedVal ? Math.round(speedVal * 3.6) + ' km/h' : '0 km/h';

                var userLatLng = L.latLng(lat, lng);
                userMarker.setLatLng(userLatLng);
                map.panTo(userLatLng);

                // Calculate progress to destination
                var distToDest = userLatLng.distanceTo(L.latLng(end));
                var statusText = distToDest < 50 ? 'Arrived at destination!' : (distToDest / 1000).toFixed(2) + ' km to destination';

                sendTrackingUpdate(speedKm, 'GPS Tracking', statusText);
              },
              function(err) {
                sendTrackingUpdate('N/A', 'Error', 'GPS Error: ' + err.message);
              },
              { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 }
            );
          } else {
            sendTrackingUpdate('N/A', 'Error', 'GPS not supported on device');
          }
        }

        function stopRealTracking() {
          if (watchId) {
            navigator.geolocation.clearWatch(watchId);
          }
        }

        function toggleTrackingMode(simulate) {
          isSimulating = simulate;
          if (simulate) {
            startSimulation();
          } else {
            startRealTracking();
          }
        }

        function setMapStyle(styleUrl) {
          map.removeLayer(currentTileLayer);
          currentTileLayer = L.tileLayer(styleUrl, {
            maxZoom: 19,
            crossOrigin: true
          }).addTo(map);
        }

        function zoomIn() {
          map.zoomIn();
        }

        function zoomOut() {
          map.zoomOut();
        }
      </script>
    </body>
    </html>
  `;

  return (
    <View style={styles.container}>
      <WebViewComponent
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: mapHtml }}
        style={styles.map}
        scrollEnabled={false}
        domStorageEnabled
        javaScriptEnabled
        geolocationEnabled
        onMessage={onMessage}
      />

      {/* Header overlay */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 12,
            backgroundColor: isDark
              ? 'rgba(15, 20, 35, 0.88)'
              : 'rgba(255, 255, 255, 0.88)',
          },
        ]}
      >
        <View style={styles.headerContent}>
          <View style={styles.mapIconContainer}>
            <SymbolView
              name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
              tintColor="#8B5CF6"
              size={20}
            />
          </View>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>Live Tracking</Text>
            <Text numberOfLines={1} style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              {trackingInfo.status}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={toggleMode}
          style={({ pressed }) => [
            styles.modeToggle,
            {
              backgroundColor: isSimulating ? '#8B5CF6' : '#10B981',
              transform: [{ scale: pressed ? 0.95 : 1 }],
            },
          ]}
        >
          <Text style={styles.modeToggleText}>{isSimulating ? 'Simulate' : 'Real GPS'}</Text>
        </Pressable>
      </View>

      {/* Live Speed & Progress Overlay */}
      <View style={[styles.trackingCard, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
        <View style={styles.infoCol}>
          <Text style={styles.infoLabel}>SPEED</Text>
          <Text style={[styles.infoValue, { color: theme.text }]}>{trackingInfo.speed}</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />
        <View style={styles.infoCol}>
          <Text style={styles.infoLabel}>PROGRESS / GPS</Text>
          <Text style={[styles.infoValue, { color: theme.text }]}>{trackingInfo.progress}</Text>
        </View>
      </View>

      {/* Right control panel */}
      <View
        style={[
          styles.controlPanel,
          { bottom: insets.bottom + 160, right: insets.right + 16 },
        ]}
      >
        {/* Map type toggle */}
        <Pressable
          onPress={toggleTypeSelector}
          style={({ pressed }) => [
            styles.controlBtn,
            {
              backgroundColor: showTypeSelector
                ? '#8B5CF6'
                : isDark
                ? 'rgba(15, 20, 35, 0.9)'
                : 'rgba(255, 255, 255, 0.95)',
              transform: [{ scale: pressed ? 0.92 : 1 }],
            },
          ]}
        >
          <SymbolView
            name={{ ios: 'map', android: 'map', web: 'map' }}
            tintColor={showTypeSelector ? '#fff' : '#8B5CF6'}
            size={18}
          />
        </Pressable>

        {/* Zoom in */}
        <Pressable
          onPress={zoomIn}
          style={({ pressed }) => [
            styles.controlBtn,
            {
              backgroundColor: isDark
                ? 'rgba(15, 20, 35, 0.9)'
                : 'rgba(255, 255, 255, 0.95)',
              transform: [{ scale: pressed ? 0.92 : 1 }],
            },
          ]}
        >
          <SymbolView
            name={{ ios: 'plus', android: 'add', web: 'add' }}
            tintColor="#8B5CF6"
            size={18}
          />
        </Pressable>

        {/* Zoom out */}
        <Pressable
          onPress={zoomOut}
          style={({ pressed }) => [
            styles.controlBtn,
            {
              backgroundColor: isDark
                ? 'rgba(15, 20, 35, 0.9)'
                : 'rgba(255, 255, 255, 0.95)',
              transform: [{ scale: pressed ? 0.92 : 1 }],
            },
          ]}
        >
          <SymbolView
            name={{ ios: 'minus', android: 'remove', web: 'remove' }}
            tintColor="#8B5CF6"
            size={18}
          />
        </Pressable>
      </View>

      {/* Map type selector popup */}
      {showTypeSelector && (
        <Animated.View
          style={[
            styles.typeSelector,
            {
              bottom: insets.bottom + 160 + MAP_TYPES.length * 10 + 220,
              right: insets.right + 72,
              opacity: selectorOpacity,
              transform: [{ translateY: selectorTranslateY }],
              backgroundColor: isDark
                ? 'rgba(15, 20, 35, 0.95)'
                : 'rgba(255, 255, 255, 0.97)',
              borderColor: isDark ? 'rgba(139, 92, 246, 0.2)' : 'rgba(237, 233, 254, 1)',
            },
          ]}
        >
          <Text style={[styles.typeSelectorTitle, { color: theme.textSecondary }]}>
            MAP STYLE
          </Text>
          {MAP_TYPES.map((type) => (
            <Pressable
              key={type.id}
              onPress={() => changeMapStyle(type)}
              style={({ pressed }) => [
                styles.typeOption,
                {
                  backgroundColor:
                    selectedMapType.id === type.id
                      ? '#8B5CF620'
                      : pressed
                      ? isDark
                        ? 'rgba(255,255,255,0.05)'
                        : 'rgba(0,0,0,0.03)'
                      : 'transparent',
                  borderColor:
                    selectedMapType.id === type.id ? '#8B5CF6' : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.typeOptionText,
                  {
                    color: selectedMapType.id === type.id ? '#8B5CF6' : theme.text,
                    fontWeight: selectedMapType.id === type.id ? '600' : '400',
                  },
                ]}
              >
                {type.label}
              </Text>
              {selectedMapType.id === type.id && (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'done', web: 'done' }}
                  tintColor="#8B5CF6"
                  size={14}
                />
              )}
            </Pressable>
          ))}
        </Animated.View>
      )}

      {/* Attribution */}
      <View
        style={[
          styles.attribution,
          {
            bottom: insets.bottom + 156,
            left: insets.left + 12,
            backgroundColor: isDark
              ? 'rgba(15, 20, 35, 0.75)'
              : 'rgba(255, 255, 255, 0.75)',
          },
        ]}
      >
        <Text style={[styles.attributionText, { color: theme.textSecondary }]}>
          © OpenStreetMap contributors
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backdropFilter: 'blur(20px)',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  mapIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F5F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '400',
    marginTop: 1,
  },
  modeToggle: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  modeToggleText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  trackingCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 80,
    height: 70,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  infoCol: {
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#8492A6',
    letterSpacing: 1,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  divider: {
    width: 1,
    height: '60%',
  },
  controlPanel: {
    position: 'absolute',
    gap: 10,
    alignItems: 'center',
  },
  controlBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 8,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  typeSelector: {
    position: 'absolute',
    borderRadius: 16,
    padding: 8,
    minWidth: 160,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  typeSelectorTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginVertical: 2,
    gap: 8,
  },
  typeOptionText: {
    fontSize: 14,
  },
  attribution: {
    position: 'absolute',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  attributionText: {
    fontSize: 10,
  },
});
