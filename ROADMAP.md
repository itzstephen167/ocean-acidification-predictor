# Roadmap

Small, self-contained improvements, done one at a time.

- [x] 1. README: add a screenshot and the live link
- [x] 2. Open Graph / Twitter meta tags so shared links preview nicely
- [x] 3. Keyboard shortcuts in the explorer (← → to move the year, space to play)
- [x] 4. Shareable links: store scenario, year and dial settings in the URL
- [x] 5. Export the current projection as CSV
- [x] 6. Dark mode (follows the system setting)
- [x] 7. Accessibility: data-table fallback for the charts, check focus order and contrast
- [x] 8. Sensor-detection calculator ("how many years until a sensor can see the trend?")
- [x] 9. Region presets: polar, tropical, coastal upwelling
- [x] 10. Replace the built-in CO₂ history with the official NOAA Mauna Loa file

## Pages and interactive features

Keep the current look. These add to the design rather than replacing it.

- [x] 11. Multi-page structure: move the explorer to `explore.html`, with the side rail linking between pages and shareable links still working
- [x] 12. Scenarios page: move the scenario rows to `scenarios.html` and let visitors overlay any two scenarios on one chart
- [x] 13. Chemistry page: move the species chart to `chemistry.html` and add a "pump in CO₂" control that shows carbonate species shifting step by step
- [x] 14. Methods page: move the checks, cautions, sensor calculator and downloads to `methods.html`
- [x] 15. Timeline page: scroll through 1850–2100 with the model's pH and Ω updating at each milestone year
- [x] 16. Quiz page: predict the model's result, then see the answer computed live

## Polish and extras

None of these need outside data.

- [x] 17. Glossary page: `glossary.html` explaining pH, Ω, pCO₂, alkalinity and the other terms, linked from where each term first appears
- [x] 18. Print styles: charts and tables print cleanly, with the side rail and controls hidden
- [x] 19. Custom 404 page with links back to each page
- [x] 20. Download any chart as a PNG image
- [x] 21. "What changed?" summary on the explorer: plain-language sentence comparing the chosen year with today
- [x] 22. Remember the last scenario and dial settings between visits (URL settings still win)
- [x] 23. Marine life page: `life.html` showing which organisms are at risk as Ω falls past each threshold in the model
- [x] 24. Unit toggle on the explorer: show acidity as pH or as hydrogen-ion concentration
- [x] 25. Light / dark switch in the side rail that overrides the system setting, remembered on this device
- [x] 26. Methods page: offer the NOAA Mauna Loa CO₂ file and the export script as downloads

## Deeper tools

None of these need outside data. The model's results must not change.

- [x] 27. Scenarios page: download the two-path comparison as CSV
- [x] 28. Scenarios page: "when does each path cross?" table giving the first year each path falls below a chosen pH or Ω
- [x] 29. Scenarios page: add atmospheric CO₂ as a third measure on the comparison chart
- [x] 30. Chemistry page: seawater calculator (enter CO₂, alkalinity, temperature and salinity, get pH and Ω from the model)
- [x] 31. Timeline page: show how fast pH is falling per decade at each milestone
- [x] 32. Quiz: remember the best score on this device
- [x] 33. Explorer: sensitivity chart showing how much each dial moves pH in the chosen year
- [x] 34. Explorer: "Copy summary" button that copies the current readouts as plain text
- [x] 35. Methods page: shareable links for the sensor calculator settings
- [x] 36. Model check script: a Node script that confirms `assets/model.js` still reproduces `assets/data.js`

## Sharing, comparing and checking

None of these need outside data. The model's results must not change.

- [ ] 37. Chemistry page: shareable links for the seawater calculator settings
- [ ] 38. Chemistry page: "how much CO₂ gives this pH?" reverse lookup that solves the model backwards for a chosen pH
- [ ] 39. Timeline page: shareable links that open at a milestone year, not just a scenario
- [ ] 40. Explorer: pin the current settings and compare them with new ones side by side
- [ ] 41. Marine life page: chart of Ω over time for the chosen region, with the three thresholds marked
- [ ] 42. Quiz: end-of-run review listing each question with your guess and the model's answer
- [ ] 43. Methods page: chart of how much CO₂ rose each year since 1959, worked out from the NOAA Mauna Loa file
- [ ] 44. Link check script: a Node script that confirms every page's links, anchors and glossary terms point at something that exists
