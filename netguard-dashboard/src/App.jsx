import { HashRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { SettingsProvider, useSettings } from './hooks/useSettings'
import { DataProvider } from './hooks/useNetGuardData'
import { ImportsProvider, useImports } from './hooks/useImports'
import { FiltersProvider } from './hooks/useFilters'
import AppLayout from './layouts/AppLayout'

// Changing the data source, the token, or the set of opened flow files starts the data layer again.
function DataRoot({ children }) {
  const { settings } = useSettings()
  const { flowKey } = useImports()
  const key = settings.mode === 'files' ? `files|${flowKey}` : `live|${settings.token}`
  return <DataProvider key={key}>{children}</DataProvider>
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <SettingsProvider>
          <ImportsProvider>
            <DataRoot>
              <FiltersProvider>
                <AppLayout />
              </FiltersProvider>
            </DataRoot>
          </ImportsProvider>
        </SettingsProvider>
      </HashRouter>
    </MotionConfig>
  )
}
