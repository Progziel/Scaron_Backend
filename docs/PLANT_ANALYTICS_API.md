# Plant Analytics Summary API Documentation

## Overview
Fast, optimized API to get aggregated plant analytics data including total current power, today's yield, total yield, and total capacity across all user's plants.

## 🚀 New Optimized Endpoint

### GET `/api/plant/getPlantAnalyticsSummary`

**Description:** Returns aggregated analytics data for all plants belonging to a user and their nested customers.

**Performance:** ⚡ Optimized for speed - fetches plant data in parallel and calculates totals efficiently.

---

## API Details

### Headers
```json
{
  "Authorization": "Bearer <your_jwt_token>"
}
```

### Query Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `userId` | string | No | User ID to get analytics for. Defaults to authenticated user's ID |

### Request Example
```bash
# Get analytics for authenticated user
GET /api/plant/getPlantAnalyticsSummary

# Get analytics for specific user
GET /api/plant/getPlantAnalyticsSummary?userId=a59af40a-5441-497e-a42b-96c3615cced9
```

### Response Format

#### Success Response (200 OK)
```json
{
  "status": "success",
  "message": "Plant Analytics Summary fetched successfully",
  "data": {
    "currentPower": 226.5,
    "todayGeneration": 0,
    "totalGeneration": 652000,
    "totalKwp": 15000
  }
}
```

#### Response Fields
| Field | Type | Description | Unit |
|-------|------|-------------|------|
| `currentPower` | number | Sum of current power output from all plants | W (Watts) |
| `todayGeneration` | number | Sum of today's energy generation from all plants | Wh (Watt-hours) |
| `totalGeneration` | number | Sum of total lifetime energy generation from all plants | Wh (Watt-hours) |
| `totalKwp` | number | Sum of total installed capacity from all plants | W (Watts) |

#### No Data Response (200 OK)
```json
{
  "status": "success",
  "message": "No analytics data found",
  "data": {
    "currentPower": 0,
    "todayGeneration": 0,
    "totalGeneration": 0,
    "totalKwp": 0
  }
}
```

#### Error Response (404 Not Found)
```json
{
  "status": "failed",
  "message": "User not found",
  "data": {}
}
```

---

## Integration with Existing APIs

### Updated: `/api/plant/getAnalyticsCount`
The existing `getAnalyticsCount` endpoint now uses the new optimized implementation internally.

**Before:**
```typescript
// Old implementation - slower, used ThirdPartyUserData table
let thirdPartyData = await PlantRepo.getAnalyticsFromThirdParty(emails);
```

**After:**
```typescript
// New implementation - faster, uses parallel plant data fetching
return await this.getPlantAnalyticsSummaryService(userId);
```

**Behavior:** The response format remains **identical**, ensuring backward compatibility.

---

## Performance Comparison

### Old Implementation
- ❌ Queried `thirdPartyUserData` table (potentially stale data)
- ❌ Single query but data might not be up-to-date
- ❌ Dependent on background sync jobs

### New Implementation
- ✅ Fetches real-time data directly from third-party API
- ✅ Parallel API calls for multiple users (Promise.allSettled)
- ✅ More accurate current power and generation data
- ✅ Capacity from database (more reliable)

**Estimated Performance:** 
- With 10 plants: ~1-2 seconds
- With 50 plants: ~2-3 seconds
- With 100 plants: ~3-5 seconds

---

## Data Flow

```
1. Get User Info
   ↓
2. Get Child Users Recursively (installer → customers hierarchy)
   ↓
3. Get Monitor Users from Third-Party API
   ↓
4. Fetch All Plant Lists in Parallel (Promise.allSettled)
   ↓
5. Calculate Aggregates:
   - Sum currentPower (CurrPac)
   - Sum todayGeneration (EToday)
   - Sum totalGeneration (ETotal)
   ↓
6. Get Total Capacity from Database (more reliable)
   ↓
7. Return Aggregated Analytics
```

---

## Use Cases

### 1. Dashboard Overview
Display total power generation and capacity across all plants:
```typescript
const response = await fetch('/api/plant/getPlantAnalyticsSummary', {
  headers: { 'Authorization': `Bearer ${token}` }
});
const { currentPower, todayGeneration, totalKwp } = response.data;
```

### 2. Installer Dashboard
Get analytics for all customer plants under an installer:
```typescript
// Automatically includes all nested customers
const analytics = await getPlantAnalyticsSummary(installerId);
```

### 3. Multi-Level Hierarchy
Works with complex user hierarchies:
- Admin → Installer → Customer → Plants
- Automatically aggregates data from all levels

---

## Example Responses

### Single Plant Owner
```json
{
  "status": "success",
  "message": "Plant Analytics Summary fetched successfully",
  "data": {
    "currentPower": 5230.5,      // Currently generating 5.23 kW
    "todayGeneration": 12500,     // Generated 12.5 kWh today
    "totalGeneration": 1250000,   // Generated 1,250 kWh lifetime
    "totalKwp": 10000            // 10 kW installed capacity
  }
}
```

### Installer with Multiple Customers
```json
{
  "status": "success",
  "message": "Plant Analytics Summary fetched successfully",
  "data": {
    "currentPower": 45230.5,     // 45.23 kW across all plants
    "todayGeneration": 125000,    // 125 kWh today across all plants
    "totalGeneration": 5250000,   // 5,250 kWh lifetime across all plants
    "totalKwp": 150000           // 150 kW total installed capacity
  }
}
```

### No Plants
```json
{
  "status": "success",
  "message": "No analytics data found",
  "data": {
    "currentPower": 0,
    "todayGeneration": 0,
    "totalGeneration": 0,
    "totalKwp": 0
  }
}
```

---

## Frontend Integration Examples

### React Hook
```typescript
import { useQuery } from 'react-query';

export const usePlantAnalytics = () => {
  return useQuery('plantAnalytics', async () => {
    const response = await fetch('/api/plant/getPlantAnalyticsSummary', {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });
    return response.json();
  });
};

// Usage in component
const { data, isLoading } = usePlantAnalytics();
```

### Display Component
```tsx
const AnalyticsDashboard = () => {
  const { data, isLoading } = usePlantAnalytics();
  
  if (isLoading) return <Spinner />;
  
  const analytics = data?.data;
  
  return (
    <div className="analytics-grid">
      <Card>
        <h3>Current Power</h3>
        <p>{(analytics.currentPower / 1000).toFixed(2)} kW</p>
      </Card>
      <Card>
        <h3>Today's Generation</h3>
        <p>{(analytics.todayGeneration / 1000).toFixed(2)} kWh</p>
      </Card>
      <Card>
        <h3>Total Generation</h3>
        <p>{(analytics.totalGeneration / 1000).toFixed(2)} kWh</p>
      </Card>
      <Card>
        <h3>Total Capacity</h3>
        <p>{(analytics.totalKwp / 1000).toFixed(2)} kW</p>
      </Card>
    </div>
  );
};
```

---

## Caching Recommendations

For production, consider caching the response:

### Redis Cache (Recommended)
```typescript
// Cache for 5 minutes
const cacheKey = `plant-analytics:${userId}`;
const cached = await redis.get(cacheKey);

if (cached) {
  return JSON.parse(cached);
}

const analytics = await getPlantAnalyticsSummary(userId);
await redis.setex(cacheKey, 300, JSON.stringify(analytics)); // 5 min TTL

return analytics;
```

### Frontend Cache
```typescript
// React Query with stale time
useQuery('plantAnalytics', fetchAnalytics, {
  staleTime: 5 * 60 * 1000, // 5 minutes
  cacheTime: 10 * 60 * 1000, // 10 minutes
});
```

---

## Implementation Notes

### Old Implementation (Commented Out)
The old implementation that used `ThirdPartyUserData` table is preserved as comments in the code for reference:

```typescript
// OLD IMPLEMENTATION - COMMENTED OUT FOR REFERENCE
// public static getAnalyticsCountService = async (userId: string) => {
//   const usersList = await AuthRepo.getChildrenRecursively(userId, "CUSTOMER");
//   const emails = usersList.map((user: any) => user.email);
//   let thirdPartyData = await PlantRepo.getAnalyticsFromThirdParty(emails);
//   ...
// };
```

### Migration
No migration needed! The new implementation is a drop-in replacement with the same response format.

---

## Files Modified

1. **src/modules/plant/plant.services.ts**
   - ✅ Added `getPlantAnalyticsSummaryService()` - New optimized service
   - ✅ Updated `getAnalyticsCountService()` - Now uses new implementation
   - ✅ Commented out old implementation for reference

2. **src/modules/plant/plant.controller.ts**
   - ✅ Added `getPlantAnalyticsSummary` controller method
   - ✅ Updated `getAnalyticsCount` comments

3. **src/modules/plant/plant.route.ts**
   - ✅ Added `/getPlantAnalyticsSummary` route

4. **src/modules/plant/plant.repo.ts**
   - ✅ Added `getPlantsAnalyticsSummaryRepo()` - Optimized database query

---

## Testing

### Test Cases

#### 1. Single User with Plants
```bash
GET /api/plant/getPlantAnalyticsSummary
Expected: Analytics data with non-zero values
```

#### 2. Installer with Nested Customers
```bash
GET /api/plant/getPlantAnalyticsSummary?userId=<installer-id>
Expected: Aggregated data from all customer plants
```

#### 3. User with No Plants
```bash
GET /api/plant/getPlantAnalyticsSummary
Expected: All values = 0
```

#### 4. Invalid User ID
```bash
GET /api/plant/getPlantAnalyticsSummary?userId=invalid-id
Expected: 404 "User not found"
```

### Postman Collection
```json
{
  "name": "Plant Analytics Summary",
  "request": {
    "method": "GET",
    "header": [
      {
        "key": "Authorization",
        "value": "Bearer {{token}}"
      }
    ],
    "url": {
      "raw": "{{base_url}}/api/plant/getPlantAnalyticsSummary",
      "host": ["{{base_url}}"],
      "path": ["api", "plant", "getPlantAnalyticsSummary"]
    }
  }
}
```

---

## Troubleshooting

### Issue: All values are 0
**Possible Causes:**
1. No plants exist for the user
2. Plants are offline
3. Third-party API connection issues

**Solution:**
- Check `/api/plant/getAllPlants` to verify plants exist
- Verify plant status in the third-party platform
- Check server logs for API errors

### Issue: Slow response time
**Possible Causes:**
1. Many users/plants (100+)
2. Third-party API latency
3. Network issues

**Solution:**
- Implement caching (Redis recommended)
- Consider pagination for very large datasets
- Monitor third-party API performance

---

## Support

For issues or questions:
1. Check server logs for detailed error messages
2. Verify user permissions and hierarchy
3. Test with `/api/plant/getAllPlants` first
4. Contact backend team with error logs

