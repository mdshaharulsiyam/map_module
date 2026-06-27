import { useTheme } from '@/hooks/use-theme';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

const WebViewComponent = WebView as any;

const INITIAL_REGION = {
  latitude: 23.8103,
  longitude: 90.4125,
  zoom: 13,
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
  // {
  //   id: 'cycle',
  //   label: 'Cycle Map',
  //   url: 'https://{s}.tile.thunderforest.com/cycle/{z}/{x}/{y}.png?apikey=3b313ef0f9464d2698ad4422e11894d8',
  // },
  {
    id: 'topo',
    label: 'Topo Map',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
  },
];

export function OSMMap() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const webViewRef = useRef<any>(null);

  const [selectedMapType, setSelectedMapType] = useState<MapTypeOption>(MAP_TYPES[0]);
  const [showTypeSelector, setShowTypeSelector] = useState(false);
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

  const recenterMap = () => {
    const js = `recenter(${INITIAL_REGION.latitude}, ${INITIAL_REGION.longitude});`;
    webViewRef.current?.injectJavaScript(js);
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
        }).setView([${INITIAL_REGION.latitude}, ${INITIAL_REGION.longitude}], ${INITIAL_REGION.zoom});

        var currentTileLayer = L.tileLayer('${selectedMapType.url}', {
          maxZoom: 19,
          crossOrigin: true
        }).addTo(map);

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

        function recenter(lat, lng) {
          map.setView([lat, lng], 13, { animate: true, duration: 0.8 });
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
              name={{ ios: 'map.fill', android: 'map', web: 'map' }}
              tintColor="#3B82F6"
              size={20}
            />
          </View>
          <View>
            <Text style={[styles.headerTitle, { color: theme.text }]}>OpenStreetMap</Text>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              Free & API-Key Free Map Data
            </Text>
          </View>
        </View>
        <View style={[styles.osmBadge, { borderColor: isDark ? '#2563EB22' : '#DBEAFE' }]}>
          <Text style={styles.osmBadgeText}>OSM</Text>
        </View>
      </View>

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
                ? '#3B82F6'
                : isDark
                  ? 'rgba(15, 20, 35, 0.9)'
                  : 'rgba(255, 255, 255, 0.95)',
              transform: [{ scale: pressed ? 0.92 : 1 }],
            },
          ]}
        >
          <SymbolView
            name={{ ios: 'map', android: 'map', web: 'map' }}
            tintColor={showTypeSelector ? '#fff' : '#3B82F6'}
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
            tintColor="#3B82F6"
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
            tintColor="#3B82F6"
            size={18}
          />
        </Pressable>

        {/* Re-center */}
        <Pressable
          onPress={recenterMap}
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
            tintColor="#3B82F6"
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
              borderColor: isDark ? 'rgba(59, 130, 246, 0.2)' : 'rgba(219, 234, 254, 1)',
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
                      ? '#3B82F620'
                      : pressed
                        ? isDark
                          ? 'rgba(255,255,255,0.05)'
                          : 'rgba(0,0,0,0.03)'
                        : 'transparent',
                  borderColor:
                    selectedMapType.id === type.id ? '#3B82F6' : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.typeOptionText,
                  {
                    color: selectedMapType.id === type.id ? '#3B82F6' : theme.text,
                    fontWeight: selectedMapType.id === type.id ? '600' : '400',
                  },
                ]}
              >
                {type.label}
              </Text>
              {selectedMapType.id === type.id && (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'done', web: 'done' }}
                  tintColor="#3B82F6"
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
    backgroundColor: '#EFF6FF',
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
    backgroundColor: '#EFF6FF',
  },
  osmBadgeText: {
    color: '#2563EB',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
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
