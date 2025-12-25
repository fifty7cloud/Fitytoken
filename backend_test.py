import requests
import sys
import json
from datetime import datetime

class FityAPITester:
    def __init__(self, base_url="https://crypto-fity.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        self.user_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")
                self.failed_tests.append({
                    'name': name,
                    'expected': expected_status,
                    'actual': response.status_code,
                    'response': response.text[:200]
                })
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            self.failed_tests.append({
                'name': name,
                'error': str(e)
            })
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test("Root API", "GET", "api/", 200)

    def test_market_coins(self):
        """Test market coins endpoint"""
        return self.run_test("Market Coins", "GET", "api/coins/market", 200)

    def test_register(self):
        """Test user registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        user_data = {
            "username": "verifyuser",
            "email": "verifytest@fity.com",
            "password": "verify123"
        }
        success, response = self.run_test("User Registration", "POST", "api/auth/register", 200, user_data)
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            print(f"   Token obtained: {self.token[:20]}...")
            return True
        return False

    def test_login(self):
        """Test user login"""
        login_data = {
            "email": "verifytest@fity.com",
            "password": "verify123"
        }
        success, response = self.run_test("User Login", "POST", "api/auth/login", 200, login_data)
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            print(f"   Login token: {self.token[:20]}...")
            return True
        return False

    def test_get_me(self):
        """Test get current user"""
        return self.run_test("Get Current User", "GET", "api/auth/me", 200)

    def test_get_wallet(self):
        """Test get wallet"""
        success, response = self.run_test("Get Wallet", "GET", "api/wallet", 200)
        if success:
            print(f"   Wallet balances: {len(response.get('balances', []))}")
            print(f"   Total value: ${response.get('total_value_usd', 0)}")
        return success

    def test_swap_coins(self):
        """Test coin swap"""
        swap_data = {
            "from_coin": "tether",
            "to_coin": "bitcoin", 
            "amount": 100.0  # Test with 100 USDT as mentioned in review request
        }
        success, response = self.run_test("Swap Coins", "POST", "api/swap", 200, swap_data)
        if success:
            print(f"   Swapped {response.get('from_amount')} USDT for {response.get('to_amount')} BTC")
            print(f"   Rate: {response.get('rate')}, Fee: {response.get('fee')}")
        return success

    def test_create_custom_coin(self):
        """Test creating custom coin"""
        timestamp = datetime.now().strftime('%H%M%S')
        coin_data = {
            "name": f"VerifyCoin{timestamp}",
            "symbol": f"VER{timestamp}",
            "initial_supply": 1000000,
            "description": "A test coin for verification"
        }
        success, response = self.run_test("Create Custom Coin", "POST", "api/coins/custom", 200, coin_data)
        if success:
            print(f"   Created coin: {response.get('name')} ({response.get('symbol')})")
            print(f"   Supply: {response.get('total_supply')}")
        return success

    def test_get_custom_coins(self):
        """Test get custom coins"""
        return self.run_test("Get Custom Coins", "GET", "api/coins/custom", 200)

    def test_get_transactions(self):
        """Test get transactions"""
        success, response = self.run_test("Get Transactions", "GET", "api/transactions", 200)
        if success:
            print(f"   Found {len(response)} transactions")
        return success

    def test_coin_price(self):
        """Test individual coin price"""
        return self.run_test("Get Bitcoin Price", "GET", "api/coins/price/bitcoin", 200)

def main():
    print("🚀 Starting Fity API Tests...")
    print("=" * 50)
    
    tester = FityAPITester()
    
    # Test basic endpoints first
    print("\n📡 Testing Basic Endpoints...")
    tester.test_root_endpoint()
    tester.test_market_coins()
    tester.test_coin_price()
    
    # Test authentication
    print("\n🔐 Testing Authentication...")
    if not tester.test_register():
        print("❌ Registration failed, trying login...")
        if not tester.test_login():
            print("❌ Both registration and login failed, stopping authenticated tests")
            print(f"\n📊 Basic Tests Results: {tester.tests_passed}/{tester.tests_run}")
            return 1
    
    tester.test_get_me()
    
    # Test wallet operations
    print("\n💰 Testing Wallet Operations...")
    tester.test_get_wallet()
    
    # Test swap functionality
    print("\n🔄 Testing Swap Operations...")
    tester.test_swap_coins()
    
    # Test custom coins
    print("\n🪙 Testing Custom Coins...")
    tester.test_create_custom_coin()
    tester.test_get_custom_coins()
    
    # Test transactions
    print("\n📋 Testing Transactions...")
    tester.test_get_transactions()
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.failed_tests:
        print("\n❌ Failed Tests:")
        for test in tester.failed_tests:
            error_msg = test.get('error', f"Expected {test.get('expected')}, got {test.get('actual')}")
            print(f"   - {test['name']}: {error_msg}")
    
    success_rate = (tester.tests_passed / tester.tests_run) * 100 if tester.tests_run > 0 else 0
    print(f"\n✨ Success Rate: {success_rate:.1f}%")
    
    return 0 if success_rate >= 80 else 1

if __name__ == "__main__":
    sys.exit(main())