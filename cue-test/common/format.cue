// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

package common

import "github.com/perses/shared/cue/common/migrate"

myFormat: #format & {
	unit:          "decimal"
	decimalPlaces: 0
	shortValues:   false
}

// Standard unit key + org display label (multi-axis still keys on unit).
myFormatWithCustomLabel: #format & {
	unit:          "ops/sec"
	customLabel:   "pnr/mn"
	shortValues:   true
	decimalPlaces: 1
}

defaultFormats: [...#format] & [
	{},
	{decimalPlaces: 2},
	{customLabel: "requests"},
]

invalidFormats: [...matchN(0, [#format])] & [
	{unit: "percent", shortValues: true},
	{unit: "date-iso", decimalPlaces: 2},
	{unit: "unknown"},
]

electricityFormats: [for u in ["watts", "volt-amperes-reactive", "volt-amperes", "watt-hours", "volt-ampere-reactive-hours", "volt-ampere-hours", "ampere-hours", "ohms", "volts", "amperes"] {
	#format & {unit: u, decimalPlaces: 2, shortValues: true}
}]

migratedElectricityFormats: [for id in ["watt", "voltampreact", "voltamp", "watth", "amph", "ohm", "volt", "amp"] {
	#format & {unit: migrate.#mapping.unit[id]}
}]

frequencyFormat: #format & #frequencyFormat & {
	unit:          migrate.#mapping.unit.hertz
	decimalPlaces: 2
	shortValues:   true
}
