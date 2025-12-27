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

    def test_create_graduation_coin(self):
        """Test creating custom coin with graduation enabled"""
        timestamp = datetime.now().strftime('%H%M%S')
        coin_data = {
            "name": f"GradCoin{timestamp}",
            "symbol": f"GRAD{timestamp}",
            "initial_supply": 1000000,
            "description": "A test coin with graduation enabled",
            "enable_graduation": True,
            "graduation_target": 5000.0
        }
        success, response = self.run_test("Create Graduation Coin", "POST", "api/coins/custom", 200, coin_data)
        if success:
            print(f"   Created graduation coin: {response.get('name')} ({response.get('symbol')})")
            print(f"   Graduation enabled: {response.get('graduation_enabled')}")
            print(f"   Target: ${response.get('graduation_target')}")
            print(f"   Is presale: {response.get('is_presale')}")
            self.graduation_coin_id = response.get('id')
        return success

    def test_get_graduation_coin(self):
        """Test getting graduation coin details"""
        if not hasattr(self, 'graduation_coin_id'):
            print("   No graduation coin ID available")
            return False
        
        success, response = self.run_test("Get Graduation Coin", "GET", f"api/coins/custom/{self.graduation_coin_id}", 200)
        if success:
            print(f"   Graduation percentage: {response.get('graduation_percentage', 0)}%")
            print(f"   Progress: ${response.get('graduation_progress', 0)}")
            print(f"   Creator has bought: {response.get('creator_has_bought', False)}")
            print(f"   Is graduated: {response.get('is_graduated', False)}")
        return success

    def test_buy_graduation_coin_as_creator(self):
        """Test buying graduation coin as creator (first purchase)"""
        if not hasattr(self, 'graduation_coin_id'):
            print("   No graduation coin ID available")
            return False
        
        success, response = self.run_test("Buy Graduation Coin (Creator)", "POST", f"api/coins/custom/{self.graduation_coin_id}/buy?amount_usd=1000", 200)
        if success:
            print(f"   Tokens received: {response.get('tokens_received')}")
            print(f"   Is presale: {response.get('is_presale')}")
            print(f"   Graduation %: {response.get('graduation_percentage')}%")
            print(f"   Message: {response.get('message')}")
        return success

    def test_buy_graduation_coin_progress(self):
        """Test buying graduation coin to increase progress"""
        if not hasattr(self, 'graduation_coin_id'):
            print("   No graduation coin ID available")
            return False
        
        # Create another user to buy from
        timestamp = datetime.now().strftime('%H%M%S')
        buyer_data = {
            "username": f"buyer{timestamp}",
            "email": f"buyer{timestamp}@test.com",
            "password": "test123"
        }
        reg_success, reg_response = self.run_test("Create Buyer User", "POST", "api/auth/register", 200, buyer_data)
        
        if reg_success:
            # Store original token
            original_token = self.token
            # Use buyer token
            self.token = reg_response['token']
            
            # Buy to increase graduation progress
            success, response = self.run_test("Buy Graduation Coin (Buyer)", "POST", f"api/coins/custom/{self.graduation_coin_id}/buy?amount_usd=2000", 200)
            if success:
                print(f"   Buyer tokens received: {response.get('tokens_received')}")
                print(f"   New graduation %: {response.get('graduation_percentage')}%")
                print(f"   Is graduated: {response.get('is_graduated')}")
            
            # Restore original token
            self.token = original_token
            return success
        return False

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

    # ============= NEW WALLET & PAYMENT TESTS =============
    
    def test_get_payment_packages(self):
        """Test get payment packages"""
        success, response = self.run_test("Get Payment Packages", "GET", "api/payments/packages", 200)
        if success:
            packages = response.get('packages', [])
            print(f"   Found {len(packages)} packages")
            for pkg in packages:
                print(f"   - {pkg['name']}: ${pkg['price']} for {pkg['usdt']} USDT")
        return success

    def test_connect_external_wallet(self):
        """Test connecting external wallet"""
        wallet_data = {
            "wallet_address": "0x742d35Cc6634C0532925a3b8D4C9db96590e4CAF",
            "wallet_type": "metamask",
            "chain": "ethereum"
        }
        success, response = self.run_test("Connect External Wallet", "POST", "api/wallet/connect", 200, wallet_data)
        if success:
            print(f"   Connected {response.get('wallet_type')} wallet on {response.get('chain')}")
        return success

    def test_get_external_wallets(self):
        """Test get external wallets"""
        success, response = self.run_test("Get External Wallets", "GET", "api/wallet/external", 200)
        if success:
            print(f"   Found {len(response)} external wallets")
        return success

    def test_transfer_to_user(self):
        """Test transfer to another user"""
        # First create another user to transfer to
        timestamp = datetime.now().strftime('%H%M%S')
        recipient_data = {
            "username": f"recipient{timestamp}",
            "email": f"recipient{timestamp}@test.com",
            "password": "test123"
        }
        reg_success, reg_response = self.run_test("Create Recipient User", "POST", "api/auth/register", 200, recipient_data)
        
        if reg_success:
            recipient_id = reg_response['user']['id']
            transfer_data = {
                "to_user_id": recipient_id,
                "coin_id": "tether",
                "amount": 50.0
            }
            success, response = self.run_test("Transfer to User", "POST", "api/wallet/transfer", 200, transfer_data)
            if success:
                print(f"   Transferred {response.get('amount')} {response.get('coin')} to user {recipient_id}")
            return success
        return False

    def test_buy_tokens_checkout(self):
        """Test creating buy tokens checkout session"""
        buy_data = {
            "package_id": "starter",
            "origin_url": "https://crypto-fity.preview.emergentagent.com"
        }
        success, response = self.run_test("Create Buy Tokens Checkout", "POST", "api/payments/buy-tokens", 200, buy_data)
        if success:
            print(f"   Checkout URL: {response.get('checkout_url')[:50]}...")
            print(f"   Session ID: {response.get('session_id')}")
        return success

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
    
    # Test graduation feature
    print("\n🎓 Testing Crypto Graduation...")
    tester.test_create_graduation_coin()
    tester.test_get_graduation_coin()
    tester.test_buy_graduation_coin_as_creator()
    tester.test_buy_graduation_coin_progress()
    
    # Test transactions
    print("\n📋 Testing Transactions...")
    tester.test_get_transactions()
    
    # Test new wallet & payment features
    print("\n💳 Testing Payment Packages...")
    tester.test_get_payment_packages()
    
    print("\n🔗 Testing External Wallet Connection...")
    tester.test_connect_external_wallet()
    tester.test_get_external_wallets()
    
    print("\n💸 Testing User Transfer...")
    tester.test_transfer_to_user()
    
    print("\n🛒 Testing Buy Tokens...")
    tester.test_buy_tokens_checkout()
    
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