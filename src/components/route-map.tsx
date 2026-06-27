import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/use-theme';

const WebViewComponent = WebView as any;

const ROUTE_POINTS = {
  start: { latitude: 23.7937, longitude: 90.4066, name: 'Banani (Start)' },
  end: { latitude: 23.7330, longitude: 90.4172, name: 'Motijheel (End)' },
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

export function RouteMap() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const webViewRef = useRef<any>(null);
  
  const [selectedMapType, setSelectedMapType] = useState<MapTypeOption>(MAP_TYPES[0]);
  const [showTypeSelector, setShowTypeSelector] = useState(false);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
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

  const resetRoute = () => {
    webViewRef.current?.injectJavaScript('resetRoute();');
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
      if (data.type === 'ROUTE_INFO') {
        setRouteInfo({
          distance: `${data.distance} km`,
          duration: `${data.duration} mins`,
        });
      } else if (data.type === 'ROUTE_INFO_FALLBACK') {
        setRouteInfo({
          distance: `${data.distance} km`,
          duration: 'N/A',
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
          font-weight: 500 !important;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06) !important;
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map', {
          zoomControl: false,
          attributionControl: false,
          fadeAnimation: true,
          zoomAnimation: true
        }).setView([23.7634, 90.4119], 12);

        var currentTileLayer = L.tileLayer('${selectedMapType.url}', {
          maxZoom: 19,
          crossOrigin: true
        }).addTo(map);

        var startIcon = L.divIcon({
          html: '<div style="background-color: #10B981; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(16,185,129,0.6);"></div>',
          className: 'custom-pin-start',
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        });

        var endIcon = L.divIcon({
          html: '<div style="background-color: #EF4444; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(239,68,68,0.6);"></div>',
          className: 'custom-pin-end',
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        });

        var start = [${ROUTE_POINTS.start.latitude}, ${ROUTE_POINTS.start.longitude}];
        var end = [${ROUTE_POINTS.end.latitude}, ${ROUTE_POINTS.end.longitude}];
        var routeLine;

        // Add Markers
        L.marker(start, { icon: startIcon }).addTo(map).bindTooltip('<b>Start:</b> Banani', {
          permanent: true,
          direction: 'top',
          className: 'custom-tooltip'
        });

        L.marker(end, { icon: endIcon }).addTo(map).bindTooltip('<b>End:</b> Motijheel', {
          permanent: true,
          direction: 'top',
          className: 'custom-tooltip'
        });

        function fetchRoute() {
          var url = 'https://router.project-osrm.org/route/v1/driving/' + start[1] + ',' + start[0] + ';' + end[1] + ',' + end[0] + '?geometries=geojson&overview=full';
          
          fetch(url)
            .then(function(res) { return res.json(); })
            .then(function(data) {
              if (data.routes && data.routes.length > 0) {
                var route = data.routes[0];
                var distanceKm = (route.distance / 1000).toFixed(2);
                var durationMin = Math.round(route.duration / 60);

                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'ROUTE_INFO',
                  distance: distanceKm,
                  duration: durationMin
                }));

                if (routeLine) {
                  map.removeLayer(routeLine);
                }

                routeLine = L.geoJSON(route.geometry, {
                  style: {
                    color: '#3B82F6',
                    weight: 6,
                    opacity: 0.8
                  }
                }).addTo(map);

                map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
              } else {
                drawFallbackLine();
              }
            })
            .catch(function(err) {
              console.log('OSRM routing failed:', err);
              drawFallbackLine();
            });
        }

        function drawFallbackLine() {
          if (routeLine) {
            map.removeLayer(routeLine);
          }
          routeLine = L.polyline([start, end], {
            color: '#EF4444',
            weight: 4,
            dashArray: '5, 10',
            opacity: 0.8
          }).addTo(map);
          map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
          
          var straightDistance = (L.latLng(start).distanceTo(L.latLng(end)) / 1000).toFixed(2);
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'ROUTE_INFO_FALLBACK',
            distance: straightDistance,
            duration: 'N/A'
          }));
        }

        // Fetch on startup
        fetchRoute();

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

        function resetRoute() {
          if (routeLine) {
            map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
          }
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
              name={{ ios: 'arrow.triangle.turn.up.right.diamond.fill', android: 'navigation', web: 'navigation' }}
              tintColor="#10B981"
              size={20}
            />
          </View>
          <View>
            <Text style={[styles.headerTitle, { color: theme.text }]}>Route Navigator</Text>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              OSRM Driving path
            </Text>
          </View>
        </View>
        <View style={[styles.osmBadge, { borderColor: isDark ? '#10B98122' : '#D1FAE5', backgroundColor: '#ECFDF5' }]}>
          <Text style={[styles.osmBadgeText, { color: '#10B981' }]}>ROUTING</Text>
        </View>
      </View>

      {/* Route Info Overlay */}
      {routeInfo && (
        <View style={[styles.routeInfoCard, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>DISTANCE</Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>{routeInfo.distance}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]} />
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>EST. TIME</Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>{routeInfo.duration}</Text>
          </View>
        </View>
      )}

      {/* Right control panel */}
      <View
        style={[
          styles.controlPanel,
          { bottom: insets.bottom + 80, right: insets.right + 16 },
        ]}
      >
        {/* Map type toggle */}
        <Pressable
          onPress={toggleTypeSelector}
          style={({ pressed }) => [
            styles.controlBtn,
            {
              backgroundColor: showTypeSelector
                ? '#10B981'
                : isDark
                ? 'rgba(15, 20, 35, 0.9)'
                : 'rgba(255, 255, 255, 0.95)',
              transform: [{ scale: pressed ? 0.92 : 1 }],
            },
          ]}
        >
          <SymbolView
            name={{ ios: 'map', android: 'map', web: 'map' }}
            tintColor={showTypeSelector ? '#fff' : '#10B981'}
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
            tintColor="#10B981"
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
            tintColor="#10B981"
            size={18}
          />
        </Pressable>

        {/* Re-center */}
        <Pressable
          onPress={resetRoute}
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
            name={{
              ios: 'location.fill',
              android: 'my_location',
              web: 'my_location',
            }}
            tintColor="#10B981"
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
              bottom: insets.bottom + 80 + MAP_TYPES.length * 10 + 220,
              right: insets.right + 72,
              opacity: selectorOpacity,
              transform: [{ translateY: selectorTranslateY }],
              backgroundColor: isDark
                ? 'rgba(15, 20, 35, 0.95)'
                : 'rgba(255, 255, 255, 0.97)',
              borderColor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(209, 250, 229, 1)',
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
                      ? '#10B98120'
                      : pressed
                      ? isDark
                        ? 'rgba(255,255,255,0.05)'
                        : 'rgba(0,0,0,0.03)'
                      : 'transparent',
                  borderColor:
                    selectedMapType.id === type.id ? '#10B981' : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.typeOptionText,
                  {
                    color: selectedMapType.id === type.id ? '#10B981' : theme.text,
                    fontWeight: selectedMapType.id === type.id ? '600' : '400',
                  },
                ]}
              >
                {type.label}
              </Text>
              {selectedMapType.id === type.id && (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'done', web: 'done' }}
                  tintColor="#10B981"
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
            bottom: insets.bottom + 76,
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
  },
  mapIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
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
  osmBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  osmBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  routeInfoCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 80,
    height: 70,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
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
