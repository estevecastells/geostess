import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Medal, TrendingUp, Target, Crown } from "lucide-react";
import { useEffect } from "react";

export default function RankQuiz() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Population Rank Quiz - Guess World Rankings | GeoStess";
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary via-secondary to-accent">
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto space-y-12">
          {/* Hero Section */}
          <section className="text-center space-y-6">
            <h1 className="text-5xl md:text-6xl font-bold text-white drop-shadow-lg">
              Population Rank Quiz
            </h1>
            <p className="text-xl md:text-2xl text-white/90 max-w-2xl mx-auto">
              Guess where countries rank in global population standings
            </p>
            <Button
              onClick={() => navigate("/?mode=rank")}
              size="lg"
              className="h-16 px-12 text-xl font-bold bg-white text-primary hover:bg-white/90 shadow-[var(--shadow-game)]"
            >
              Start Rank Quiz →
            </Button>
          </section>

          {/* Features Grid */}
          <section className="grid md:grid-cols-2 gap-6">
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Crown className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">World Rankings</h3>
              <p className="text-muted-foreground">
                Learn where each country stands in global population rankings from #1 to 65+.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Target className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Proximity Scoring</h3>
              <p className="text-muted-foreground">
                Earn points based on how close your rank guess is. Perfect guesses earn 1000 points!
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Medal className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Top Country Highlights</h3>
              <p className="text-muted-foreground">
                Special animations and indicators for the top 3 most populous countries.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <TrendingUp className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Growth Statistics</h3>
              <p className="text-muted-foreground">
                See population growth rates and demographic trends after each guess.
              </p>
            </Card>
          </section>

          {/* SEO Content */}
          <article className="bg-card/80 backdrop-blur rounded-lg p-8 space-y-6">
            <h2 className="text-3xl font-bold">Master Global Population Rankings</h2>
            <p className="text-muted-foreground">
              The Population Rank Quiz offers a unique perspective on world demographics by focusing on relative positions 
              rather than absolute numbers. Can you guess which countries are in the top 10? Which are in the top 50? 
              This quiz helps you understand the demographic hierarchy of nations and how countries compare to each other.
            </p>
            
            <h3 className="text-2xl font-bold">Understanding Population Rankings</h3>
            <p className="text-muted-foreground">
              Population rankings reveal important geopolitical realities. The most populous countries often have the 
              largest economies and greatest global influence. By learning these rankings, you gain insight into world 
              power dynamics, market sizes, and demographic trends that shape our global society.
            </p>

            <h3 className="text-2xl font-bold">Scoring System</h3>
            <p className="text-muted-foreground">
              Points are awarded based on how close your rank guess is to the actual rank. A perfect guess earns 1000 points, 
              while being off by just one position still earns excellent points. The scoring gradually decreases as your 
              guess gets further from the actual rank, encouraging you to think carefully about relative population sizes.
            </p>

            <h3 className="text-2xl font-bold">Why Learn Population Rankings?</h3>
            <ul className="space-y-2 text-muted-foreground list-disc list-inside">
              <li>Understand global demographic distribution and power structures</li>
              <li>Learn which countries have the largest and smallest populations</li>
              <li>Discover surprising facts about relative population sizes</li>
              <li>Perfect for students of geography, economics, and international relations</li>
              <li>Develop better global awareness and cultural understanding</li>
              <li>See how population correlates with economic and political influence</li>
            </ul>

            <h3 className="text-2xl font-bold">Top Population Countries</h3>
            <p className="text-muted-foreground">
              The quiz features special recognition for the world's most populous nations. India and China compete for the 
              #1 position with over 1.4 billion people each, while the United States holds #3 with over 330 million. 
              Can you guess which countries round out the top 10? Play to find out and test your demographic knowledge!
            </p>

            <h3 className="text-2xl font-bold">Educational Applications</h3>
            <p className="text-muted-foreground">
              This quiz is particularly valuable for social studies, geography, and economics classes. It helps students 
              understand demographic trends, global population distribution, and the relationship between population size 
              and national influence. The competitive format makes learning these concepts engaging and memorable.
            </p>
          </article>

          {/* CTA Section */}
          <section className="text-center py-8">
            <Card className="p-8 bg-card/80 backdrop-blur">
              <h2 className="text-3xl font-bold mb-4">Ready to Rank the World?</h2>
              <p className="text-muted-foreground mb-6 text-lg">
                Test your knowledge of global population rankings today!
              </p>
              <Button
                onClick={() => navigate("/?mode=rank")}
                size="lg"
                className="h-14 px-10 text-lg font-bold bg-gradient-to-r from-primary to-secondary"
              >
                Play Rank Quiz Now
              </Button>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}
