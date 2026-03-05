import { CommonModule } from '@angular/common';
import { Component, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import * as L from 'leaflet';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements AfterViewInit {

  map!: L.Map;

  selectedAddresses: string[] = [];
  selectedMarkers = new Set<string>();

  // MARKERS (ritiri)
  locations = [
    { address: "Viale dello Zodiaco 4, 80144 Napoli", coords: [40.9016, 14.2907] },
    { address: "Viale delle Industrie 34, 80144 Napoli", coords: [40.9051, 14.2919] },
    { address: "Via Toledo 50, 80134 Napoli", coords: [40.8492, 14.2530] },
    { address: "Via Chiaia 120, 80121 Napoli", coords: [40.8391, 14.2475] },
    { address: "Corso Umberto I 10, 80138 Napoli", coords: [40.8515, 14.2685] },
    { address: "Piazza del Plebiscito, 80132 Napoli", coords: [40.8359, 14.2488] },
    { address: "Via Partenope 45, 80121 Napoli", coords: [40.8353, 14.2493] },
    { address: "Via Caracciolo 5, 80122 Napoli", coords: [40.8395, 14.2349] },
    { address: "Via Marina 100, 80133 Napoli", coords: [40.8418, 14.2537] },
    { address: "Via dei Tribunali 60, 80138 Napoli", coords: [40.8495, 14.2672] }
  ];

  // MOCK AUTISTI
  drivers = [
    { name: 'Mario Rossi', coords: [40.8400, 14.2500], assigned: [] as string[], marker: null as L.Marker | null, color: 'blue' },
    { name: 'Luigi Bianchi', coords: [40.9000, 14.2900], assigned: [] as string[], marker: null as L.Marker | null, color: 'red' }
  ];

  markerMap = new Map<string, L.Marker>();
  linesMap = new Map<string, L.Polyline>();

  // ICONE RITIRI
  ritiriIcons = {
    default: L.icon({ iconUrl: 'https://cdn-icons-png.flaticon.com/512/252/252025.png', iconSize: [30, 30], iconAnchor: [15, 30] }),
    selected: L.icon({ iconUrl: 'https://cdn-icons-png.flaticon.com/512/190/190411.png', iconSize: [30, 30], iconAnchor: [15, 30] }),
    assigned: L.icon({ iconUrl: 'https://cdn-icons-png.flaticon.com/512/753/753345.png', iconSize: [30, 30], iconAnchor: [15, 30] })
  };

  // ICONE AUTISTI
  driverIcons = {
    default: L.icon({ iconUrl: 'https://cdn-icons-png.flaticon.com/512/1995/1995479.png', iconSize: [30, 30], iconAnchor: [15, 30] }),
    assigned: L.icon({ iconUrl: 'https://cdn-icons-png.flaticon.com/512/1995/1995471.png', iconSize: [30, 30], iconAnchor: [15, 30] })
  };

  constructor(private cdr: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    this.map = L.map('map').setView([40.8500, 14.2600], 13);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>',
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(this.map);

    // MARKER RITIRI
    this.locations.forEach(loc => {
      const marker = L.marker(loc.coords as L.LatLngExpression, { icon: this.ritiriIcons.default }).addTo(this.map);
      marker.bindTooltip(loc.address, { permanent: false, direction: 'top' });

      marker.on('click', () => {
        if (this.selectedMarkers.has(loc.address)) {
          this.selectedMarkers.delete(loc.address);
          this.selectedAddresses = this.selectedAddresses.filter(a => a !== loc.address);
          marker.setIcon(this.ritiriIcons.default);
        } else {
          this.selectedMarkers.add(loc.address);
          this.selectedAddresses.push(loc.address);
          marker.setIcon(this.ritiriIcons.selected);
        }
        this.cdr.detectChanges();
      });

      this.markerMap.set(loc.address, marker);
    });

    // MARKER AUTISTI
    this.drivers.forEach(driver => {
      const marker = L.marker(driver.coords as L.LatLngExpression, { icon: this.driverIcons.default }).addTo(this.map);
      marker.bindTooltip(driver.name, { permanent: false, direction: 'top' });
      driver.marker = marker;
    });
  }

  assignAll() {
    // reset assegnazioni
    this.drivers.forEach(d => d.assigned = []);
    this.markerMap.forEach((marker, addr) => {
      const loc = this.locations.find(l => l.address === addr);
      if (loc && !this.selectedMarkers.has(addr)) {
        marker.setIcon(this.ritiriIcons.default);
      }
    });

    // rimuovi linee esistenti
    this.linesMap.forEach(line => line.remove());
    this.linesMap.clear();

    // ritiri non selezionati manualmente
    const unassigned = this.locations.filter(loc => !this.selectedMarkers.has(loc.address));

    // assegna ottimizzando distanza
    unassigned.forEach(loc => {
      const distances = this.drivers.map(driver => ({
        driver,
        dist: Math.hypot(driver.coords[0]-loc.coords[0], driver.coords[1]-loc.coords[1])
      })).filter(d => d.driver.assigned.length < 3);

      if (distances.length === 0) return;

      distances.sort((a,b) => a.dist - b.dist);
      const chosen = distances[0].driver;
      chosen.assigned.push(loc.address);

      const marker = this.markerMap.get(loc.address);
      if (marker) marker.setIcon(this.ritiriIcons.assigned);
    });

    // crea linee colorate
    this.drivers.forEach(d => {
      if (d.assigned.length > 0) {
        const latlngs = [d.coords, ...d.assigned.map(addr => this.locations.find(l => l.address===addr)!.coords)];
        const line = L.polyline(latlngs as L.LatLngExpression[], { color: d.color, weight: 3 }).addTo(this.map);
        this.linesMap.set(d.name, line);

        // icona camion all’inizio della linea
        L.marker(d.coords as L.LatLngExpression, { icon: this.driverIcons.assigned }).addTo(this.map);
      }

      // aggiorna icona autista
      if (d.marker) d.marker.setIcon(d.assigned.length > 0 ? this.driverIcons.assigned : this.driverIcons.default);
    });

    this.cdr.detectChanges();
  }
}