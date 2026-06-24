// Sidebar.tsx
import React, { useState } from 'react'
import styles from './style.module.css'
import logo from '../../assets/logo.svg'
import LeadsIcon from '../../assets/leads.svg?react'

interface NavItem {
  id: string
  icon?: React.ReactNode 
  label: string
}

/*const topItems: NavItem[] = [
  { id: 'home',     icon: <HomeIcon />,    label: 'Accueil'  },
  { id: 'files',    icon: <FileIcon />,    label: 'Fichiers'  },
  { id: 'messages', icon: <MailIcon />,    label: 'Messages'  },
]

const bottomItems: NavItem[] = [
  { id: 'menu',     icon: <MenuIcon />,    label: 'Menu'      },
]*/

const topItems: NavItem[] = [
  { id: 'leads',     icon: <LeadsIcon/>,    label: 'Leads'  }
]

const bottomItems: NavItem[] = [
  { id: 'menu',     icon: null,    label: 'Menu'      },
]


 const Sidebar: React.FC = () => {
  const [active, setActive] = useState<string>('home')

  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <img src={logo} alt="Logo" className={styles.logoImage} />
      </div>

      <nav className={styles.nav}>
        {topItems.map(item => (
          <button
            key={item.id}
            className={`${styles.navItem} ${active === item.id ? styles.active : ''}`}
            onClick={() => setActive(item.id)}
            aria-label={item.label}
            aria-current={active === item.id ? 'page' : undefined}
          >
            {item.icon}
          </button>
        ))}
      </nav>

      <div className={styles.bottom}>
        {bottomItems.map(item => (
          <button
            key={item.id}
            className={styles.navItem}
            aria-label={item.label}
          >
            {item.icon}
          </button>
        ))}
      </div>
    </aside>
  )
}

export default Sidebar