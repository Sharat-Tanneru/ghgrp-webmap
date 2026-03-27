// ---------------------------------------------
// Create the base Leaflet map and set a default view
// ---------------------------------------------
var map = L.map('map').setView([39.5, -98.5], 4);

// ---------------------------------------------
// Add the OpenStreetMap basemap layer
// ---------------------------------------------
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

// ---------------------------------------------
// Load the GeoJSON data file and start building the map layers
// ---------------------------------------------
fetch('ghgrp_cleaned.geojson')
  .then(response => response.json())
  .then(data => {

    // ---------------------------------------------
    // Create a marker cluster group to organize many facility points
    // ---------------------------------------------
    var markers = L.markerClusterGroup();

    // ---------------------------------------------
    // Store all layers so search, filter, and reset can reuse them
    // ---------------------------------------------
    var allLayers = [];

    // ---------------------------------------------
    // Store unique industry types for the dropdown menu
    // ---------------------------------------------
    var industrySet = new Set();

    // ---------------------------------------------
    // Build the GeoJSON layer and style each point by emissions
    // ---------------------------------------------
    var geojsonLayer = L.geoJSON(data, {
      pointToLayer: function (feature, latlng) {
        var emissions = parseFloat(feature.properties["Total reported direct emissions"]) || 0;

        var color = "green";
        var radius = 4;

        if (emissions > 1000000) {
          color = "red";
          radius = 12;
        } else if (emissions > 500000) {
          color = "orange";
          radius = 10;
        } else if (emissions > 100000) {
          color = "yellow";
          radius = 8;
        } else if (emissions > 50000) {
          radius = 6;
        }

        return L.circleMarker(latlng, {
          radius: radius,
          fillColor: color,
          color: "#000",
          weight: 1,
          fillOpacity: 0.7
        });
      },

      // ---------------------------------------------
      // Add popup and hover tooltip information for each facility
      // ---------------------------------------------
      onEachFeature: function (feature, layer) {
        var props = feature.properties;

        var formattedEmissions = Number(props["Total reported direct emissions"] || 0).toLocaleString();

        var info =
          "<b>" + (props["Facility Name"] || "N/A") + "</b><br>" +
          "State: " + (props["State"] || "N/A") + "<br>" +
          "City: " + (props["City"] || "N/A") + "<br>" +
          "County: " + (props["County"] || "N/A") + "<br>" +
          "Industry: " + (props["Sectors_Industry_Type"] || "N/A") + "<br>" +
          "NAICS Code: " + (props["Primary NAICS Code"] || "N/A") + "<br>" +
          "Total Emissions: " + formattedEmissions;

        // Click popup
        layer.bindPopup(info);

        // Hover tooltip
        layer.bindTooltip(info, {
          sticky: true,
          direction: "top",
          opacity: 0.95
        });

        // Collect industry type values for dropdown
        var industry = props["Sectors_Industry_Type"];
        if (industry && industry.trim() !== "") {
          industrySet.add(industry.trim());
        }
      }
    });

    // ---------------------------------------------
    // Add each feature layer into the cluster group and layer list
    // ---------------------------------------------
    geojsonLayer.eachLayer(function(layer) {
      markers.addLayer(layer);
      allLayers.push(layer);
    });

    // ---------------------------------------------
    // Add clustered markers to the map
    // ---------------------------------------------
    map.addLayer(markers);

    // ---------------------------------------------
    // Automatically zoom the map to show all loaded facilities
    // ---------------------------------------------
    var group = L.featureGroup(allLayers);
    map.fitBounds(group.getBounds(), { padding: [20, 20] });

    // ---------------------------------------------
    // Build the industry dropdown options from unique values
    // ---------------------------------------------
    var industrySelect = document.getElementById("industrySelect");

    Array.from(industrySet).sort().forEach(function(industry) {
      var option = document.createElement("option");
      option.value = industry;
      option.textContent = industry;
      industrySelect.appendChild(option);
    });

    // ---------------------------------------------
    // Search facilities using the industry text box
    // ---------------------------------------------
    document.getElementById("searchBtn").addEventListener("click", function() {
      var query = document.getElementById("searchBox").value.toLowerCase().trim();

      markers.clearLayers();
      var matchedLayers = [];

      allLayers.forEach(function(layer) {
        var industry = (layer.feature.properties["Sectors_Industry_Type"] || "").toLowerCase();

        if (industry.includes(query)) {
          markers.addLayer(layer);
          matchedLayers.push(layer);
        }
      });

      if (matchedLayers.length > 0) {
        var group = L.featureGroup(matchedLayers);
        map.fitBounds(group.getBounds(), { padding: [20, 20] });
      } else {
        alert("No matching industry type found.");
      }
    });

    // ---------------------------------------------
    // Filter facilities using the dropdown industry selection
    // ---------------------------------------------
    document.getElementById("filterBtn").addEventListener("click", function() {
      var selectedIndustry = industrySelect.value.toLowerCase().trim();

      markers.clearLayers();
      var matchedLayers = [];

      allLayers.forEach(function(layer) {
        var industry = (layer.feature.properties["Sectors_Industry_Type"] || "").toLowerCase().trim();

        if (selectedIndustry === "" || industry === selectedIndustry) {
          markers.addLayer(layer);
          matchedLayers.push(layer);
        }
      });

      if (matchedLayers.length > 0) {
        var group = L.featureGroup(matchedLayers);
        map.fitBounds(group.getBounds(), { padding: [20, 20] });
      } else {
        alert("No matching industry type found.");
      }
    });

    // ---------------------------------------------
    // Reset the map, search box, dropdown, and all visible layers
    // ---------------------------------------------
    document.getElementById("resetBtn").addEventListener("click", function() {
      document.getElementById("searchBox").value = "";
      industrySelect.value = "";

      markers.clearLayers();

      allLayers.forEach(function(layer) {
        markers.addLayer(layer);
      });

      var fullGroup = L.featureGroup(allLayers);
      map.fitBounds(fullGroup.getBounds(), { padding: [20, 20] });
    });

  })
  .catch(error => console.log("Error loading GeoJSON:", error));

// ---------------------------------------------
// Create a legend to explain the emissions color categories
// ---------------------------------------------
var legend = L.control({ position: "bottomright" });

legend.onAdd = function () {
  var div = L.DomUtil.create("div", "info legend");

  div.innerHTML += "<h4>Emissions</h4>";
  div.innerHTML += '<i style="background: red"></i> > 1,000,000<br>';
  div.innerHTML += '<i style="background: orange"></i> 500k – 1M<br>';
  div.innerHTML += '<i style="background: yellow"></i> 100k – 500k<br>';
  div.innerHTML += '<i style="background: green"></i> < 100k<br>';

  return div;
};

legend.addTo(map);