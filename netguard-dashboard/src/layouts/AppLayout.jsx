import { Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import StatusBanners from './StatusBanners'
import OverviewPage from '../pages/OverviewPage'
import AlertsPage from '../pages/AlertsPage'
import TrafficPage from '../pages/TrafficPage'
import PacketAnalyzerPage from '../pages/PacketAnalyzerPage'
import NetworkMapPage from '../pages/NetworkMapPage'
import DevicesPage from '../pages/DevicesPage'
import DeviceDetailPage from '../pages/DeviceDetailPage'
import AnalyticsPage from '../pages/AnalyticsPage'
import SettingsPage from '../pages/SettingsPage'
import DataSourcesPage from '../pages/DataSourcesPage'
import NotFoundPage from '../pages/NotFoundPage'

export default function AppLayout() {
  const location = useLocation()
  // Device pages share one transition so switching devices does not flash.
  const pageKey = location.pathname.startsWith('/devices/') ? '/devices/detail' : location.pathname
  return (
    <div className="app">
      <Sidebar />
      <div className="main">
        <TopBar />
        <StatusBanners />
        <div className="page-scroll">
          <AnimatePresence mode="wait">
            <motion.div key={pageKey} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} style={{ minHeight: '100%' }}>
              <Routes location={location}>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/alerts" element={<AlertsPage />} />
                <Route path="/traffic" element={<TrafficPage />} />
                <Route path="/packets" element={<PacketAnalyzerPage />} />
                <Route path="/map" element={<NetworkMapPage />} />
                <Route path="/devices" element={<DevicesPage />} />
                <Route path="/devices/:ip" element={<DeviceDetailPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/sources" element={<DataSourcesPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
