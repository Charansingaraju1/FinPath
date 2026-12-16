import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Logo';
import { Modal } from './Modal';
import { ShieldCheck, HeartHandshake, Compass, ArrowUpRight } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

type PolicyType = 'privacy' | 'terms' | 'security' | null;

export const Footer: React.FC = () => {
  const [activePolicy, setActivePolicy] = useState<PolicyType>(null);

  const policyContent: Record<Exclude<PolicyType, null>, { title: string; body: string[] }> = {
    privacy: {
      title: 'Privacy Policy & Data Minimization',
      body: [
        'FinPath stores only the financial profile inputs, target goals, transactions, and customer discovery notes you explicitly submit.',
        'We never ask for bank logins, account numbers, UPI PINs, or payment card numbers.',
        'You can export all your records as JSON or CSV, or permanently delete your account and associated records anytime from Settings.',
      ],
    },
    terms: {
      title: 'Terms of Educational Use',
      body: [
        'FinPath is an educational financial planning and opportunity discovery workspace, not a SEBI-registered investment advisor, broker, or lender.',
        'All break-even figures, revenue scenarios, and goal projections are deterministic estimates generated strictly from your own inputs.',
        'FinPath does not guarantee business outcomes or income. Validate real customer demand before spending capital.',
      ],
    },
    security: {
      title: 'Security Practices',
      body: [
        'Passwords are encrypted using salted BCrypt hashing before storage and are never persisted or exposed in client storage or data exports.',
        'API endpoints enforce stateless JWT bearer authentication and per-user ownership checks so your private records remain isolated.',
        'If an authentication session expires, client tokens are cleared and protected views redirect cleanly to login.',
      ],
    },
  };

  return (
    <footer className="bg-[#F0E4D7] border-t border-[#E5D8CB] pt-16 pb-20 sm:pb-14 text-[#49362E]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-[#E5D8CB]/80">
          {/* Brand info */}
          <div className="md:col-span-1 space-y-4">
            <Logo size="md" />
            <p className="text-sm text-[#79675E] leading-relaxed">
              Small steps. Bigger possibilities. Practical financial planning, real-world opportunity discovery, and step-by-step roadmap execution.
            </p>
            <div className="pt-2 text-xs text-[#79675E]">
              Designed for students, career changers, freelancers, and aspiring creators.
            </div>
          </div>

          {/* Navigation */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#49362E] mb-4">Product</h4>
            <ul className="space-y-2.5 text-sm text-[#79675E]">
              <li>
                <Link to="/opportunities" className="hover:text-[#C74634] transition-colors">
                  Problem Discovery
                </Link>
              </li>
              <li>
                <Link to="/calculator" className="hover:text-[#C74634] transition-colors">
                  Revenue Calculator
                </Link>
              </li>
              <li>
                <Link to="/#how-it-works" className="hover:text-[#C74634] transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/#roadmap" className="hover:text-[#C74634] transition-colors">
                  Milestone Roadmaps
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-[#C74634] transition-colors">
                  Financial Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* Framework & Principles */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#49362E] mb-4">Approach</h4>
            <ul className="space-y-2.5 text-sm text-[#79675E]">
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#C74634]" />
                <span>Deterministic Math</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-[#C74634]" />
                <span>Evidence-Based Validation</span>
              </li>
              <li className="flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4 text-[#C74634]" />
                <span>Responsible Planning</span>
              </li>
              <li>
                <Link to="/#trust" className="hover:text-[#C74634] transition-colors flex items-center gap-1">
                  <span>Guiding Principles</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Educational Disclaimer */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#49362E] mb-4">Educational Notice</h4>
            <p className="text-xs text-[#79675E] leading-relaxed bg-[#FFF9F1] p-3.5 rounded-xl border border-[#E5D8CB]">
              FinPath is an educational financial planning and opportunity analysis platform. It does not provide certified financial advice, broker investments, or guarantee income. Users must validate customer demand before committing startup capital.
            </p>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#79675E] gap-4 sm:pr-44">
          <p>© {CURRENT_YEAR} FinPath. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActivePolicy('privacy')}
              className="hover:text-[#C74634] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setActivePolicy('terms')}
              className="hover:text-[#C74634] transition-colors cursor-pointer"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => setActivePolicy('security')}
              className="hover:text-[#C74634] transition-colors cursor-pointer"
            >
              Security Practices
            </button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={activePolicy !== null}
        onClose={() => setActivePolicy(null)}
        title={activePolicy ? policyContent[activePolicy].title : ''}
        maxWidth="md"
      >
        {activePolicy && (
          <div className="space-y-4 text-left">
            <ul className="space-y-2.5 text-xs text-[#79675E] leading-relaxed">
              {policyContent[activePolicy].body.map((para, idx) => (
                <li key={idx} className="p-3 rounded-xl bg-white border border-[#E5D8CB]">
                  {para}
                </li>
              ))}
            </ul>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-5 py-2 rounded-full font-semibold text-xs text-white bg-[#C74634] hover:bg-[#9E3529]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </footer>
  );
};
