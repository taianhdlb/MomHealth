$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$sourceDir = Join-Path $projectRoot 'data/sources'
$outputDir = Join-Path $projectRoot 'src/features/meals/data'
New-Item -ItemType Directory -Force $outputDir | Out-Null

function Read-Amount([string]$value, [string]$expectedUnit = '') {
  if ([string]::IsNullOrWhiteSpace($value)) { return $null }
  $number = 0.0
  $numericText = ($value.Trim() -replace '\s+(g|mg)$', '').Replace(',', '.')
  if (-not [double]::TryParse($numericText, [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$number) -or $number -lt 0 -or [double]::IsInfinity($number)) {
    throw "Invalid nutrient value: $value"
  }
  if ($value.Trim() -match '\s+(g|mg)$') {
    $unit = $Matches[1]
    if ($unit -eq 'g' -and $expectedUnit -eq 'mg') { $number *= 1000 }
    elseif ($unit -eq 'mg' -and $expectedUnit -eq 'g') { $number /= 1000 }
    elseif ($unit -ne $expectedUnit) { throw "Unexpected unit in $value" }
  }
  return $number
}
function Read-Nutrient([string]$value, [string]$expectedUnit = 'g') {
  $number = Read-Amount $value $expectedUnit
  # Bảng trích xuất không phân biệt 0 thực với thiếu dữ liệu. Giữ số gốc ở CSV.
  if ($number -eq 0) { return $null }
  return $number
}

$index = 0
$foods = @(Import-Csv (Join-Path $sourceDir 'vietnam-food.csv') | ForEach-Object {
  $index++
  $calories = Read-Amount $_.'Calories (kcal)'
  if (-not $_.'TÊN THỨC ĂN' -or $null -eq $calories -or $calories -gt 1000) { throw "Invalid food row $index" }
  [ordered]@{
    code = "vn-$index"; name = $_.'TÊN THỨC ĂN'.Trim(); brands = $_.'Loại'; provider = 'vietnam-food-analysis'; basis = 'g'
    caloriesPer100 = $calories
    nutritionPer100 = [ordered]@{
      protein = Read-Nutrient $_.'Protein (g)'; carbs = Read-Nutrient $_.'Carbonhydrates (g)'
      fat = Read-Nutrient $_.'Fat (g)'; fiber = Read-Nutrient $_.'Chất xơ (g)'
      sugars = $null; sodium = Read-Nutrient $_.'Natri (mg)' 'mg'
    }
  }
})
$index = 0
$recipes = @(Import-Csv (Join-Path $sourceDir 'nutricare.csv') | ForEach-Object {
  $index++
  if ($_.'Tiêu đề' -and $_.'Nguyên liệu') {
    [ordered]@{ id = "nutricare-$index"; name = $_.'Tiêu đề'.Trim(); ingredients = $_.'Nguyên liệu'.Trim() }
  }
})
$foods | ConvertTo-Json -Depth 6 -Compress | Set-Content (Join-Path $outputDir 'vietnam-foods.json') -Encoding utf8
$recipes | ConvertTo-Json -Depth 4 -Compress | Set-Content (Join-Path $outputDir 'nutricare-recipes.json') -Encoding utf8
[ordered]@{
  foods = $foods.Count; recipes = $recipes.Count; omittedRecipes = $index - $recipes.Count
  sources = @(
    @{ repository = 'technoob05/NutriCare_Agents'; commit = 'd0993d0cc48b777ba70479877627fa54a10459fe'; file = 'public/data/vn_food_translated.csv'; sha256 = (Get-FileHash (Join-Path $sourceDir 'nutricare.csv')).Hash },
    @{ repository = 'nguyenkhangme/Vietnamese-Food-Nutrition-Analysis'; commit = '3e62770d874a6665137b9fd6fe25b63ff016556d'; file = 'data/data.csv'; sha256 = (Get-FileHash (Join-Path $sourceDir 'vietnam-food.csv')).Hash }
  )
} | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $sourceDir 'manifest.json') -Encoding utf8
Write-Output "Imported $($foods.Count) foods and $($recipes.Count) recipes; omitted $($index - $recipes.Count) incomplete recipes."
